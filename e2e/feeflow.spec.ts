import { test, expect } from '@playwright/test';

test.describe('FeeFlow – Smart Fee Management System E2E Suite', () => {

  test('1. Admin Login & Dashboard Metrics Verification', async ({ page }) => {
    await page.goto('/login');

    // Verify Title & Brand
    await expect(page).toHaveTitle(/FeeFlow|CampusPay/);
    await expect(page.getByText('CampusPay').first()).toBeVisible();

    // Click quick demo admin account and login
    await page.getByText('Principal / Super Admin').click();
    await page.locator('button[type="submit"]').click();

    // Wait for Dashboard to load
    await expect(page).toHaveURL(/.*admin\/dashboard/);

    // Check 4 Key Stat Cards
    await expect(page.getByText('Total Students')).toBeVisible();
    await expect(page.getByText('Total Fees Collected')).toBeVisible();
    await expect(page.getByText('Pending Fees')).toBeVisible();
    await expect(page.getByText('Overdue Dues')).toBeVisible();
  });

  test('2. Students Directory & Search Filter', async ({ page }) => {
    await page.goto('/login');
    await page.getByText('Principal / Super Admin').click();
    await page.locator('button[type="submit"]').click();

    // Navigate to Students
    await page.getByRole('link', { name: 'Students Directory' }).click();
    await expect(page).toHaveURL(/.*admin\/students/);
    await expect(page.getByText('Student Directory')).toBeVisible();

    // Search for student Aarav
    const searchInput = page.getByPlaceholder('Search by student name, roll number, or admission number...');
    await searchInput.fill('Aarav');
    await page.waitForTimeout(500);

    await expect(page.getByText('Aarav Sharma').first()).toBeVisible();
  });

  test('3. Fee Structure Management', async ({ page }) => {
    await page.goto('/login');
    await page.getByText('Principal / Super Admin').click();
    await page.locator('button[type="submit"]').click();

    // Navigate to Fee Structures
    await page.getByRole('link', { name: 'Fee Structures' }).click();
    await expect(page).toHaveURL(/.*admin\/fee-structures/);
    await expect(page.getByText('Fee Structures & Courses')).toBeVisible();
  });

  test('4. Payment Reminders & Overdue Tracking', async ({ page }) => {
    await page.goto('/login');
    await page.getByText('Principal / Super Admin').click();
    await page.locator('button[type="submit"]').click();

    // Navigate to Reminders
    await page.getByRole('link', { name: 'Due Reminders' }).click();
    await expect(page).toHaveURL(/.*admin\/reminders/);
    await expect(page.getByText('Fee Reminders & Overdue Tracking')).toBeVisible();
  });

  test('5. Student Portal Login & Fee Ledger', async ({ page }) => {
    await page.goto('/login');

    // Click Student Demo Account (Aarav Sharma)
    await page.getByText('Demo Student: Aarav Sharma (BCA)').click();
    await page.locator('button[type="submit"]').click();

    // Should navigate to Student Portal Dashboard
    await expect(page).toHaveURL(/.*student\/dashboard/);
    await expect(page.getByText(/Welcome, Aarav!/)).toBeVisible();

    // Verify student fee metrics
    await expect(page.getByText('Total Program Fee')).toBeVisible();
    await expect(page.getByText('Total Fee Paid')).toBeVisible();
    await expect(page.getByText('Current Remaining Balance')).toBeVisible();

    // Navigate to Installment Plan
    await page.getByRole('link', { name: 'Installment Plan' }).click();
    await expect(page).toHaveURL(/.*student\/installments/);

    // Navigate to Receipts
    await page.getByRole('link', { name: 'My Receipts' }).click();
    await expect(page).toHaveURL(/.*student\/receipts/);
  });

  test('6. Principal Email Enquiry Desk & Click-to-View Detailed View', async ({ page }) => {
    await page.goto('/login');
    await page.getByText('Principal / Super Admin').click();
    await page.locator('button[type="submit"]').click();

    // Navigate to Student Enquiries desk
    await page.getByRole('link', { name: 'Student Enquiries' }).click();
    await expect(page).toHaveURL(/.*admin\/enquiries/);

    // Verify Principal Email Enquiry Desk header and metric counters
    await expect(page.getByText('Principal Email Enquiry Desk')).toBeVisible();
    await expect(page.getByText('Student Email Enquiries')).toBeVisible();
    await expect(page.getByText('Total Email Tickets')).toBeVisible();
    await expect(page.getByText('Open / Needs Action')).toBeVisible();

    // Click on the first ticket in the inbox list to open its large detailed view
    const firstTicket = page.getByText('Click to view details & reply →').first();
    await expect(firstTicket).toBeVisible();
    await firstTicket.click();

    // Verify that the detailed view opened with student profile, ledger stats, and AI reply
    await expect(page.getByText('Back to Inbox')).toBeVisible();
    await expect(page.getByText('Live College Fee Ledger Status')).toBeVisible();
    await expect(page.getByText('Total Agreed Program Fee')).toBeVisible();
    await expect(page.getByText("Student's Email Subject & Message (Inbound)")).toBeVisible();
    await expect(page.getByText('Official Email Response to Student')).toBeVisible();
    await expect(page.getByText('Delivered via SendGrid')).toBeVisible();

    // Click 'Back to Inbox' button
    await page.getByRole('button', { name: 'Back to Inbox' }).click();
    await expect(page.getByText('Student Email Enquiries')).toBeVisible();
  });

  test('7. Non-Email AI Finance CFO, Risk Radar, Audit CSV & Student Smart EMI', async ({ page }) => {
    await page.goto('/login');
    await page.getByText('Principal / Super Admin').click();
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/.*admin\/dashboard/);

    // Verify AI CFO strip on Dashboard
    await expect(page.getByText('AI Finance CFO & Defaulter Predictor')).toBeVisible();

    // Verify AI Finance & EMI Desk + new Section 2 modules
    await page.getByRole('link', { name: /AI Finance & EMI/ }).click();
    await expect(page).toHaveURL(/.*admin\/ai-finance/);
    await expect(page.getByText('30-Day AI Cashflow Forecast')).toBeVisible();
    await expect(page.getByText('30 / 60 / 90-Day Cashflow Forecast')).toBeVisible();
    await expect(page.getByText('AI Anomaly & Duplicate Guard')).toBeVisible();
    await expect(page.getByText('AI Scholarship & Concession Recommender')).toBeVisible();
    await expect(page.getByText('Automated Late-Fine Rule Engine')).toBeVisible();
    await expect(page.getByText('AI Defaulter Risk Radar & Scholarship Waivers')).toBeVisible();
    await expect(page.getByText('AI Smart EMI & Fee Extension Approvals')).toBeVisible();

    // Test Ask Your Ledger query
    await page.getByPlaceholder(/Ask AI CFO/).fill('BCA');
    await page.getByRole('button', { name: /Ask CFO/ }).click();
    await expect(page.getByText(/Ask Your Ledger/)).toBeVisible();
  });

  test('8. Bulk CSV Upload, Fee Heads, QR No-Dues Pass & Shareable Parent Pay Link', async ({ page }) => {
    // 1. Check Bulk CSV Upload trigger on Students page
    await page.goto('/login');
    await page.getByText('Principal / Super Admin').click();
    await page.locator('button[type="submit"]').click();
    await page.getByRole('link', { name: 'Students Directory' }).click();
    await expect(page.getByRole('button', { name: 'Bulk CSV Upload' })).toBeVisible();
    await page.getByRole('button', { name: 'Bulk CSV Upload' }).click();
    await expect(page.getByText('Bulk CSV Student Upload')).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();

    // 2. Check Student Fee Heads Breakdown, Share Parent Pay Link & No-Dues QR Pass
    await page.goto('/login');
    await page.getByText('Demo Student: Aarav Sharma (BCA)').click();
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/.*student\/dashboard/);
    await expect(page.getByText('Academic Fee Heads Breakdown')).toBeVisible();
    await expect(page.getByRole('link', { name: /No-Dues QR Pass/ })).toBeVisible();

    // Generate Shareable Parent Pay Link and verify public checkout page loads
    await page.getByRole('button', { name: /Share Parent Pay Link/ }).click();
    const openLink = page.getByRole('link', { name: /Open Parent Checkout/ });
    await expect(openLink).toBeVisible();
    const href = await openLink.getAttribute('href');
    expect(href).toContain('/parent-pay/');

    await page.goto(href!);
    await expect(page.getByText('Parent Quick-Pay Checkout Portal')).toBeVisible();
    await expect(page.getByText('Aarav Sharma')).toBeVisible();

    // 3. Check Public QR No-Dues Pass page
    await page.goto('/verify/no-dues/BCA2024001');
    await expect(page.getByText('Digital No-Dues & Exam Hall-Ticket Pass')).toBeVisible();
    await expect(page.getByText('Aarav Sharma')).toBeVisible();
  });

  test('9. Mobile-Gated QR Scan-to-Pay Simulated Flow (Zero Real Money)', async ({ browser }) => {
    const uniq = Date.now();
    const desktopCtx = await browser.newContext();
    const desktopPage = await desktopCtx.newPage();

    await desktopPage.goto('/register');
    await desktopPage.getByPlaceholder('e.g. Rahul Sharma').fill('QR Tester');
    await desktopPage.getByPlaceholder('e.g. rahul.sharma@gmail.com').fill(`qr.${uniq}@campuspay.edu`);
    await desktopPage.getByPlaceholder('9876543210').fill('9876543210');
    await desktopPage.getByPlaceholder('Min. 6 characters').fill('Student@123');
    await desktopPage.locator('button[type="submit"]').click();
    await expect(desktopPage).toHaveURL(/.*student\/dashboard/, { timeout: 10000 });

    // Open Payment Gateway Modal -> default UPI/QR tab
    await desktopPage.getByRole('button', { name: /Pay Fee Online/ }).click();
    await expect(desktopPage.getByText(/Waiting for phone QR scan/)).toBeVisible();

    // Extract the QR session token URL shown in the modal
    const urlText = await desktopPage.locator('span.font-mono.truncate').first().innerText();
    const match = urlText.match(/\/qr-pay\/(QR-[A-Z0-9-]+)/);
    expect(match).not.toBeNull();
    const qrPath = `/qr-pay/${match![1]}`;

    // Open QR URL in separate Mobile viewport context (simulating phone scan)
    const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const phonePage = await phoneCtx.newPage();
    await phonePage.goto(qrPath);

    await expect(phonePage.getByText(/Academic Demo Mode/i)).toBeVisible();
    await expect(phonePage.getByText('QR Tester')).toBeVisible();

    // Desktop should live-update to QR Scanned status!
    await expect(desktopPage.getByText(/QR Scanned on Phone!/)).toBeVisible({ timeout: 5000 });

    // Enter amount on phone and confirm simulated demo payment
    const phoneAmountInput = phonePage.getByPlaceholder('Enter amount on phone');
    await phoneAmountInput.fill('500');
    await phonePage.getByRole('button', { name: /Pay ₹500 \(Demo\)/ }).click();

    await expect(phonePage.getByText('Simulated Payment Recorded')).toBeVisible();
    // Desktop automatically unlocks and shows Payment Successful!
    await expect(desktopPage.getByText('Payment Successful')).toBeVisible({ timeout: 6000 });

    await phoneCtx.close();
    await desktopCtx.close();
  });

  test('10. 3-Month Installment Rule, Next-Sem Lock & 1-Year Annual Fee Payment', async ({ page }) => {
    const uniq = Date.now() + 1;
    await page.goto('/register');

    await page.getByPlaceholder('e.g. Rahul Sharma').fill('Kiran Mehta');
    await page.getByPlaceholder('e.g. rahul.sharma@gmail.com').fill(`kiran.${uniq}@campuspay.edu`);
    await page.getByPlaceholder('9876543210').fill('9876543210');
    await page.getByPlaceholder('Min. 6 characters').fill('Student@123');
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/.*student\/dashboard/, { timeout: 10000 });
    await page.getByRole('link', { name: 'Installment Plan' }).click();
    await expect(page.getByText(/3-Month Payment Rule:/)).toBeVisible();
    await expect(page.getByText('Next Sem Locked').first()).toBeVisible();

    // Pay Sem 1 Part 1 via Card -> shifts Part 2 to +3 months & locks it
    await page.locator('button', { hasText: /^Pay ₹/ }).first().click();
    await page.getByRole('button', { name: /Debit \/ Credit Card/ }).click();
    await page.getByPlaceholder('4532 8900 1234 5678').fill('4532890012345678');
    await page.getByPlaceholder('08/28').fill('08/28');
    await page.getByPlaceholder('•••').fill('123');
    await page.locator('button', { hasText: /^Pay ₹/ }).last().click();

    await expect(page.getByText('Payment Successful')).toBeVisible({ timeout: 10000 });
    // Close ReceiptModal (if open on top) and RealisticPaymentModal
    const closeButtons = page.getByRole('button', { name: 'Close' });
    const count = await closeButtons.count();
    for (let i = count - 1; i >= 0; i--) {
      if (await closeButtons.nth(i).isVisible()) {
        await closeButtons.nth(i).click();
      }
    }

    // Now Part 2 is shifted +3 months ahead and locked; only 1-Year Annual Fee is available
    await expect(page.getByText('Locked (3-Mo Wait)').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Pay 1-Year Full Fee/ })).toBeVisible();
  });

});
