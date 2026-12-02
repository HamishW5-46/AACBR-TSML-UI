import { test, expect } from '@playwright/test';

test.use({ timezoneId: 'Australia/Perth', locale: 'en-AU' });
for (const [context, address, conference] of [
  ['online', 'Online', 'https://zoom.us/j/123'],
  ['in-person', '1 Main St, Canberra, ACT, Australia', undefined],
  ['hybrid', '1 Main St, Canberra, ACT, Australia', 'https://zoom.us/j/123'],
] as const) {
  test(
    context +
      ' lists host time and shows both host and browser times across DST',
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
      const row = page.getByRole('row').filter({
        has: page.getByRole('cell', { name: 'Sunday Meeting', exact: true }),
      });
      await expect(row.locator('time')).toContainText('9:00 am');
      await expect(row.locator('.tsml-timezone')).toHaveText('AEDT');
      await expect(row.locator('time')).toHaveAttribute(
        'title',
        'Australia/Sydney'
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
      await expect(
        page.locator('dd').filter({ hasText: '6:00 am' })
      ).toContainText('UTC+08:00');
      await expect(page.getByText(/04\/10\/2026/)).toBeVisible();
    }
  );
}

test.describe('responsive timezone column', () => {
  for (const width of [320, 390, 768, 1024]) {
    test(
      'keeps timezone below the time without overlapping at ' + width + 'px',
      async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.clock.setFixedTime(new Date('2026-12-03T00:00:00Z'));
        await page.route('http://tsml.e2e.test/**', route =>
          route.fulfill({
            json: [
              {
                slug: 'thursday',
                name: 'Canberra Daily Reflections and 12 Steps Thursday',
                day: 4,
                time: '10:00',
                timezone: 'Australia/Sydney',
                formatted_address: 'Online',
                conference_url: 'https://zoom.us/j/123',
              },
            ],
          })
        );
        await page.goto('/tests/e2e/fixture.html');
        const row = page.getByRole('row').filter({
          has: page.getByRole('cell', {
            name: 'Canberra Daily Reflections and 12 Steps Thursday',
            exact: true,
          }),
        });
        const timezone = row.locator('.tsml-timezone');
        await expect(timezone).toHaveText('AEDT');
        const time = await row.locator('time span').first().boundingBox();
        const zone = await timezone.boundingBox();
        const name = await row.locator('td.tsml-name a').boundingBox();
        expect(zone!.y).toBeGreaterThanOrEqual(time!.y + time!.height - 1);
        expect(zone!.x + zone!.width).toBeLessThanOrEqual(name!.x);
        expect(time!.x + time!.width).toBeLessThanOrEqual(name!.x);
        if (width === 390)
          await page.screenshot({
            path: test.info().outputPath('meeting-finder-mobile.png'),
            fullPage: true,
          });
      }
    );
  }
});

test.describe('matching browser and host timezones', () => {
  test.use({ timezoneId: 'Australia/Sydney' });
  test('still displays both labelled times and the UTC browser offset', async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2026-12-03T00:00:00Z'));
    await page.route('http://tsml.e2e.test/**', route =>
      route.fulfill({
        json: [
          {
            slug: 'thursday',
            name: 'Thursday Meeting',
            day: 4,
            time: '10:00',
            timezone: 'Australia/Sydney',
            formatted_address: 'Online',
            conference_url: 'https://zoom.us/j/123',
          },
        ],
      })
    );
    await page.goto('/tests/e2e/fixture.html');
    await page
      .getByRole('cell', { name: 'Thursday Meeting', exact: true })
      .click();
    await expect(
      page.getByText('Venue / Host Time', { exact: true })
    ).toBeVisible();
    await expect(
      page.getByText('Your Time (Browser Timezone)', { exact: true })
    ).toBeVisible();
    await expect(
      page.locator('dd').filter({ hasText: 'UTC+11:00' })
    ).toContainText('10:00 am');
  });
});
