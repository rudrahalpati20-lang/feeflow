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

  test('7. Student Digital ID Card, Smart Attendance, Notice Board & Public QR Verify', async ({ page }) => {
    await page.goto('/login');
    await page.getByText('Demo Student: Aarav Sharma (BCA)').click();
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/.*student\/dashboard/);

    // Digital ID & Certificates
    await page.getByRole('link', { name: 'Digital ID & Certs' }).click();
    await expect(page).toHaveURL(/.*student\/id-card/);
    await expect(page.getByText('STUDENT IDENTITY CARD')).toBeVisible();
    await expect(page.getByText('Request Official Certificate')).toBeVisible();

    // Smart Attendance
    await page.getByRole('link', { name: 'Smart Attendance' }).click();
    await expect(page).toHaveURL(/.*student\/attendance/);
    await expect(page.getByText('Smart Attendance Tracker')).toBeVisible();

    // Notice Board
    await page.getByRole('link', { name: 'Notice Board' }).click();
    await expect(page).toHaveURL(/.*student\/notices/);
    await expect(page.getByText('Digital Notice Board & Circulars')).toBeVisible();

    // Public QR Verification (No login required)
    await page.goto('/verify/student/BCA2024001');
    await expect(page.getByText('Verified Authentic Credential')).toBeVisible();
    await expect(page.getByText('Aarav Sharma')).toBeVisible();
  });

  test('8. Admin Attendance Desk, Certificates Desk & Notice Board', async ({ page }) => {
    await page.goto('/login');
    await page.getByText('Principal / Super Admin').click();
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/.*admin\/dashboard/);

    await page.getByRole('link', { name: 'Attendance Desk' }).click();
    await expect(page).toHaveURL(/.*admin\/attendance/);
    await expect(page.getByText('Class Attendance Desk')).toBeVisible();

    await page.getByRole('link', { name: 'Certificates Desk' }).click();
    await expect(page).toHaveURL(/.*admin\/certificates/);
    await expect(page.getByText('Certificates & No-Dues Approval Desk')).toBeVisible();

    await page.getByRole('link', { name: 'Notice Board' }).click();
    await expect(page).toHaveURL(/.*admin\/notices/);
    await expect(page.getByText('Digital Notice Board & Circulars')).toBeVisible();
  });

});
