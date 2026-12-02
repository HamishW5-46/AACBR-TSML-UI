import { test, expect } from '@playwright/test';

test.use({ timezoneId: 'Australia/Perth', locale: 'en-AU' });
for (const [context, address, conference] of [
  ['online', 'Online', 'https://zoom.us/j/123'],
  ['in-person', '1 Main St, Canberra, ACT, Australia', undefined],
  ['hybrid', '1 Main St, Canberra, ACT, Australia', 'https://zoom.us/j/123'],
] as const) {
  test(
    context + ' shows browser time and retains venue/host time across DST',
    async ({ page }) => {
      await page.clock.setFixedTime(new Date('2026-10-02T02:00:00Z'));
      await page.route('http://tsml.e2e.test/**', route =>
        route.fulfill({
          json: [
            {
              slug: 'sunday',
              name: 'Sunday Meeting',
              day: 0,
              time: '09:00',
              end_time: '10:00',
              timezone: 'Australia/Sydney',
              formatted_address: address,
              conference_url: conference,
              updated: '2026-10-04',
            },
          ],
        })
      );
      // Deliberately retain a source fallback to exercise existing embeds.
      await page.route('**/tests/e2e/fixture.html', async route => {
        const response = await route.fetch();
        await route.fulfill({
          response,
          body: (await response.text()).replace(
            'id="tsml-ui"',
            'id="tsml-ui" data-timezone="UTC"'
          ),
        });
      });
      await page.goto('/tests/e2e/fixture.html');
      const row = page
        .getByRole('row')
        .filter({
          has: page.getByRole('cell', { name: 'Sunday Meeting', exact: true }),
        });
      await expect(row.locator('time')).toContainText('6:00 am');
      await expect(row.locator('time')).toHaveAttribute(
        'title',
        'Australia/Perth'
      );
      await page
        .getByRole('cell', { name: 'Sunday Meeting', exact: true })
        .click();
      await expect(
        page.getByText('Your Time (Browser Timezone)', { exact: true })
      ).toBeVisible();
      await expect(
        page.getByText('Venue / Host Time', { exact: true })
      ).toBeVisible();
      await expect(
        page.locator('dd').filter({ hasText: '9:00 am' })
      ).toBeVisible();
      await expect(page.getByText(/04\/10\/2026/)).toBeVisible();
    }
  );
}
