const assert = require('node:assert/strict');
const path = require('node:path');

module.exports = async function responsive({a, b, open, seat, login, base, log, out}) {
    const overflow = [];

    async function inspect(page, name, width) {
        await page.evaluate(() => document.fonts.ready.then(() => true));
        const [visible, total] = await page.evaluate(() => [
            document.documentElement.clientWidth,
            document.documentElement.scrollWidth
        ]);
        log(name, width, 'viewport and document widths', visible, total);
        await page.screenshot({path: path.join(out, name + '-' + width + '.png'), fullPage: true});
        if (total > visible + 1) overflow.push(name + ' ' + width + 'px: ' + (total - visible) + 'px overflow');
    }

    for (const width of [390, 1366]) {
        await a.setViewportSize({width, height: 844});
        await open(a);
        const labels = await a.locator('button.cs-seat').evaluateAll(
            buttons => buttons.map(button => button.getAttribute('aria-label')?.trim())
        );
        assert.ok(labels.every(Boolean), 'Missing customer seat label');
        assert.equal(new Set(labels).size, 12, 'Expected 12 unique labels');
        await seat(a, 'available').focus();
        await a.keyboard.press('Space');
        await seat(a, 'selected').waitFor();
        await inspect(a, 'customer', width);
        await seat(a, 'selected').focus();
        await a.keyboard.press('Enter');
        await seat(a, 'available').waitFor();
        log('PASS customer labels and keyboard activation', width);
    }

    await open(b);
    await login(b, 'admin');
    await b.goto(base + '/admin/seats');
    await b.getByText('Seat Layout Editor', {exact: true}).waitFor();
    const selects = b.locator('.seat-admin-selectors select');
    for (const index of [0, 1]) {
        const select = selects.nth(index);
        const option = select.locator('option:not([value=""])').first();
        await option.waitFor({state: 'attached'});
        await select.selectOption({value: await option.evaluate(item => item.value)});
    }
    for (const width of [1366, 390]) {
        await b.setViewportSize({width, height: 844});
        await b.locator('button.seat-layout-chair').filter({hasText: /B5/}).first().waitFor();
        await inspect(b, 'admin', width);
    }
    assert.equal(overflow.length, 0, overflow.join(', '));
    log('PASS responsive checks. Review panel clipping in screenshots.');
};
