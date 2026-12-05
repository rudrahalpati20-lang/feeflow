import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import * as Sentry from '@sentry/node';
import { processInboundEmail } from '../routes/enquiries.js';

let imapClient: ImapFlow | null = null;
let pollTimer: NodeJS.Timeout | null = null;
let isChecking = false;
let minUid = 0;
const processedMessageIds = new Set<string>();

async function checkNewEmails(client: ImapFlow, userEmail: string) {
  if (isChecking) return;
  isChecking = true;

  try {
    const lock = await client.getMailboxLock('INBOX');
    try {
      if (minUid === 0) {
        const status = await client.status('INBOX', { uidNext: true });
        const nextVal = (status && typeof status === 'object' && 'uidNext' in status && status.uidNext) ? (status.uidNext as number) : 1;
        // On startup, check only recent UNSEEN emails (last 10 UIDs) so already-seen emails are NEVER re-processed
        minUid = Math.max(1, nextVal - 10);
        console.log(`[Gmail IMAP] Initialized. Monitoring UNSEEN incoming emails with UID >= ${minUid}`);
      }

      // Strictly search ONLY unseen messages so restarts/redeploys never re-send emails
      const messages = await client.search({ seen: false, uid: `${minUid}:*` }, { uid: true });
      if (!messages || messages.length === 0) {
        return;
      }

      for (const uid of messages) {
        if (uid >= minUid) {
          minUid = uid + 1;
        }

        try {
          // Mark as Seen immediately so concurrent instances/restarts never pick up the same email twice
          await client.messageFlagsAdd(uid.toString(), ['\\Seen'], { uid: true });

          const downloadResult = await client.download(uid.toString(), undefined, { uid: true });
          if (!downloadResult?.content) continue;

          const parsed = await simpleParser(downloadResult.content);

          const messageId = (parsed.messageId || `uid-${uid}`).trim();
          if (processedMessageIds.has(messageId)) {
            continue;
          }
          processedMessageIds.add(messageId);

          const rawFromEmail = parsed.from?.value[0]?.address?.toLowerCase().trim();
          const replyToEmail = parsed.replyTo?.value?.[0]?.address?.toLowerCase().trim();
          const fromEmail = replyToEmail || rawFromEmail;
          const fromName =
            parsed.replyTo?.value?.[0]?.name ||
            parsed.from?.value[0]?.name ||
            fromEmail ||
            '';
          const subject = parsed.subject || '(No Subject)';
          const body = (parsed.text || parsed.html || '').toString().slice(0, 3000).replace(/<[^>]+>/g, '').trim();

          if (!fromEmail) continue;

          // Skip self-sent emails from the helpdesk address itself
          if (rawFromEmail === userEmail.toLowerCase()) {
            continue;
          }

          // Filter out automated, promotional, newsletter, and system notifications
          const hasUnsubscribeHeader = parsed.headers?.has('list-unsubscribe') || false;
          const lowerSubj = subject.toLowerCase();
          const lowerBody = body.toLowerCase();

          const blockedSenderPatterns = [
            'getsentry.com',
            'sentry.io',
            'google.com',
            'railway.app',
            'render.com',
            'neon.tech',
            'github.com',
            'gitlab.com',
            'vercel.com',
            'netlify.com',
            'sendgrid.com',
            'twilio.com',
            'groq.com',
            'ollama.com',
            'activision.com',
            'docker.com',
            'npmjs.com',
            'cloudflare.com',
            'no-reply',
            'noreply',
            'donotreply',
            'do-not-reply',
            'mailer-daemon',
            'postmaster',
            'newsletter',
            'marketing',
            'notifications@',
            'updates@',
            'hello@',
            'info@',
            'comms.',
          ];

          const isSystemOrSpamEmail =
            hasUnsubscribeHeader ||
            blockedSenderPatterns.some((pattern) => fromEmail.includes(pattern)) ||
            lowerSubj.includes('security alert') ||
            lowerSubj.includes('verify your email') ||
            lowerSubj.includes('welcome to render') ||
            lowerBody.includes('unsubscribe');

          if (isSystemOrSpamEmail) {
            console.log(`[Gmail IMAP] 🚫 Filtered out spam/automated email: "${subject}" from <${fromEmail}>`);
            await client.messageFlagsAdd(uid.toString(), ['\\Seen'], { uid: true });
            continue;
          }

          console.log(`[Gmail IMAP] 📩 Inbound email from "${fromName}" <${fromEmail}>: "${subject}"`);

          const ticket = await processInboundEmail({
            rawFrom: `${fromName} <${fromEmail}>`,
            subject,
            messageBody: body,
            source: 'MOBILE_GMAIL_IMAP',
            emailMessageId: messageId,
          });

          console.log(`[Gmail IMAP] ✅ Processed ticket #${ticket.ticketNumber} for ${fromEmail}!`);
        } catch (msgErr: any) {
          Sentry.captureException(msgErr);
          console.error(`[Gmail IMAP] Error parsing message UID ${uid}:`, msgErr.message);
        }
      }
    } finally {
      lock.release();
    }
  } catch (err: any) {
    Sentry.captureException(err);
    console.error('[Gmail IMAP] Check error:', err?.message || err);
  } finally {
    isChecking = false;
  }
}

export async function startGmailListener() {
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '');

  if (!user || !pass) {
    console.log('[Gmail IMAP] GMAIL_USER or GMAIL_APP_PASSWORD not set. Skipping Gmail listener.');
    return;
  }

  try {
    console.log(`[Gmail IMAP] Connecting to imap.gmail.com for ${user}...`);

    imapClient = new ImapFlow({
      host: 'imap.gmail.com',
      port: 993,
      secure: true,
      auth: { user, pass },
      logger: false,
    });

    imapClient.on('error', (err) => {
      Sentry.captureException(err);
      console.error('[Gmail IMAP] Error:', err.message);
    });

    imapClient.on('close', () => {
      console.log('[Gmail IMAP] Connection closed. Reconnecting in 5s...');
      imapClient = null;
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      setTimeout(() => {
        startGmailListener().catch(console.error);
      }, 5000);
    });

    await imapClient.connect();
    console.log(`[Gmail IMAP] ✅ Connected to Gmail! Listening for incoming emails on ${user}...`);

    // Baseline initial check
    await checkNewEmails(imapClient, user);

    // Poll every 10 seconds for instant delivery from mobile
    pollTimer = setInterval(() => {
      if (imapClient && imapClient.usable) {
        checkNewEmails(imapClient, user).catch(console.error);
      }
    }, 10000);
  } catch (err: any) {
    Sentry.captureException(err);
    console.error('[Gmail IMAP] Connection failed:', err?.message || err);
  }
}

export async function stopGmailListener() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  if (imapClient) {
    try {
      await imapClient.logout();
    } catch {}
    imapClient = null;
  }
}
