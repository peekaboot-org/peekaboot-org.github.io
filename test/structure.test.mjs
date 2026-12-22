import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { builtPages, launch, PHONE_WIDTH, readPage, serveSite } from './site.mjs';

let site;
let browser;

before(async () => {
    site = await serveSite();
    browser = await launch();
});

after(async () => {
    await browser?.close();
    await site?.close();
});

function onPage(urlPath, options, read) {
    return readPage(browser, site.origin, urlPath, options, read);
}

const DESKTOP_WIDTH = 1280;
const SIDEBAR_PAGE = '/docs/configuration/';
const WIDE_TABLES_PAGE = '/docs/configuration/';
const NARROW_TABLE_PAGE = '/docs/error-page/';
// The page a section's navbar item links, another page of that section, a page with its own item.
const NAVBAR_CURRENT_PAGES = ['/docs/dev-toolbar/', '/docs/traces/', '/docs/api/'];

// Fragments that pages, bookmarks and the product repo linked before a section was renamed or moved.
const LEGACY_ANCHORS = [
    ['/docs/in-production/', 'what-happens-on-a-deployment'],
    ['/docs/in-production/', 'what-happens-when-you-deploy'],
    ['/docs/in-production/', 'what-it-costs-while-it-is-on'],
    ['/docs/in-production/', 'memory'],
    ['/docs/in-production/', 'what-it-cannot-do'],
    ['/docs/in-production/', 'class-path'],
    ['/docs/in-production/', 'if-you-run-it-somewhere-shared'],
    ['/docs/in-production/', 'keeping-it-out-of-the-artifact-entirely'],
    ['/docs/security/', 'running-it-in-a-deployed-environment'],
    ['/docs/security/', 'production-checklist'],
    ['/docs/security/', 'keeping-it-out-of-production-entirely'],
    ['/docs/security/', 'if-nothing-else-secures-it'],
    ['/docs/api/', 'what-insights-adds'],
    ['/docs/insights/', 'when-the-tab-isnt-there'],
    ['/docs/quick-start/', 'turn-it-on-outside-a-local-run'],
];

// Headings that were reworded, with the id that matches the new wording.
const RENAMED_SECTIONS = [
    ['/docs/api/', 'environment-and-configuration'],
    ['/docs/insights/', 'when-the-tab-appears'],
];

function idsAndLinks(urlPath) {
    return onPage(urlPath, {}, (page) => page.evaluate(() => ({
        ids: Array.from(document.querySelectorAll('[id]'), (element) => element.id),
        links: Array.from(document.querySelectorAll('a[href]'),
            (link) => ({href: link.getAttribute('href'), target: link.href})),
    })));
}

// A section is what follows an h2 up to the next one.
function sectionUnder(urlPath, headingId) {
    return onPage(urlPath, {}, (page) => page.evaluate((id) => {
        const blocks = [];
        for (let block = document.getElementById(id)?.nextElementSibling;
            block && block.tagName !== 'H2'; block = block.nextElementSibling) {
            blocks.push(block);
        }
        const within = (selector) => blocks.flatMap((block) =>
            [...(block.matches(selector) ? [block] : []), ...block.querySelectorAll(selector)]);
        return {
            links: within('a[href]').map((link) => link.getAttribute('href')),
            lists: within('ul, ol').length,
            orderedListSizes: within('ol').map((list) => list.querySelectorAll(':scope > li').length),
        };
    }, headingId));
}

function sidebarState(page) {
    return page.evaluate(() => {
        const shown = (element) => Boolean(element) && element.getClientRects().length > 0;
        const toggle = document.querySelector('.pk-sidebar__toggle');
        const controlled = document.getElementById(toggle?.getAttribute('aria-controls'));
        const width = (element) => element?.getBoundingClientRect().width;
        return {
            firstLinkShown: shown(document.querySelector('.pk-sidebar__link')),
            toggleShown: shown(toggle),
            toggleAsWideAsMain: width(toggle) === width(document.querySelector('main')),
            expanded: toggle?.getAttribute('aria-expanded') ?? null,
            toggleControlsTheLinks: Boolean(controlled?.querySelector('.pk-sidebar__link')),
        };
    });
}

function navbarMenuState(page) {
    return page.evaluate(() => {
        const burger = document.querySelector('.navbar-burger');
        return {
            menuShown: document.getElementById('navbar-menu').getClientRects().length > 0,
            burgerActive: burger.classList.contains('is-active'),
            expanded: burger.getAttribute('aria-expanded'),
        };
    });
}

// The bars the burger paints, in markup order, once Bulma has finished moving them.
function burgerDrawing(page) {
    return page.evaluate(async () => {
        const burger = document.querySelector('.navbar-burger');
        await Promise.all(
            burger.getAnimations({subtree: true}).map((animation) => animation.finished));
        const middle = ({left, top, right, bottom}) =>
            ({x: (left + right) / 2, y: (top + bottom) / 2});
        const bars = Array.from(burger.children)
            .filter((bar) => getComputedStyle(bar).opacity !== '0')
            .map((bar) => {
                const {left, top, right, bottom} = bar.getBoundingClientRect();
                const {a, b} = new DOMMatrix(getComputedStyle(bar).transform);
                const turnedBy = Math.round(Math.atan2(b, a) * 180 / Math.PI);
                return {left, top, right, bottom, turnedBy};
            });
        const outermost = (pick, side) => pick(...bars.map((bar) => bar[side]));
        return {
            bars,
            middle: middle({
                left: outermost(Math.min, 'left'),
                top: outermost(Math.min, 'top'),
                right: outermost(Math.max, 'right'),
                bottom: outermost(Math.max, 'bottom'),
            }),
            buttonMiddle: middle(burger.getBoundingClientRect()),
        };
    });
}

function withinAPixel(one, other) {
    return Math.abs(one.x - other.x) <= 1 && Math.abs(one.y - other.y) <= 1;
}

function docPages() {
    return builtPages().filter((urlPath) => urlPath.startsWith('/docs/'));
}

function contentTables(page) {
    return page.locator('.pk-content table').evaluateAll((tables) => tables.map((table) => ({
        display: getComputedStyle(table).display,
        inScrollBox: table.parentElement.matches('.pk-table-scroll'),
    })));
}

function tableBoxes(page) {
    return page.evaluate(() => Array.from(document.querySelectorAll('.pk-table-scroll'), (box) => ({
        overflows: box.scrollWidth > box.clientWidth,
        tabindex: box.getAttribute('tabindex'),
        role: box.getAttribute('role'),
        label: box.getAttribute('aria-label'),
    })));
}

// The table boxes once the page has heard the resize. Listeners run in the order they were
// added, so the page's own listener has run by then.
async function tableBoxesAtWidth(page, width) {
    await page.evaluate(() => {
        window.resized = new Promise((resolve) => addEventListener('resize', resolve, {once: true}));
    });
    await page.setViewportSize({width, height: page.viewportSize().height});
    await page.evaluate(() => window.resized);
    return tableBoxes(page);
}

// How wide a page that scrolls sideways is, and the outermost elements that reach past its right
// edge. An element inside a box that scrolls or clips is left out, since its box holds it in.
function sidewaysOverflow(page, pageWidth) {
    return page.evaluate((width) => {
        const scrollWidth = document.documentElement.scrollWidth;
        if (scrollWidth <= width) {
            return null;
        }
        const reachesPast = (element) => element.getBoundingClientRect().right > width;
        const heldIn = (element) => {
            for (let box = element.parentElement; box !== document.body; box = box.parentElement) {
                if (getComputedStyle(box).overflowX !== 'visible') {
                    return true;
                }
            }
            return false;
        };
        const elements = Array.from(document.body.querySelectorAll('*'))
            .filter((element) => reachesPast(element) && !reachesPast(element.parentElement)
                && !heldIn(element))
            .map((element) => [element.localName, ...element.classList].join('.'));
        return `${scrollWidth} px wide, past the edge: ${[...new Set(elements)].join(', ')}`;
    }, pageWidth);
}

test('every internal link and fragment resolves', async () => {
    const idsByPage = new Map();
    const internalLinks = [];
    for (const urlPath of builtPages()) {
        const {ids, links} = await idsAndLinks(urlPath);
        idsByPage.set(urlPath, ids);
        for (const {href, target} of links) {
            const url = new URL(target);
            if (url.origin === site.origin) {
                internalLinks.push({from: urlPath, href, target: url});
            }
        }
    }

    const answered = new Map();
    const unresolved = [];
    for (const {from, href, target} of internalLinks) {
        if (!answered.has(target.pathname)) {
            answered.set(target.pathname, (await fetch(target.origin + target.pathname)).ok);
        }
        const fragment = decodeURIComponent(target.hash.slice(1));
        const fragmentFound = !fragment || idsByPage.get(target.pathname)?.includes(fragment);
        if (!answered.get(target.pathname) || !fragmentFound) {
            unresolved.push(`${from} -> ${href}`);
        }
    }

    assert.equal(unresolved.length, 0, `unresolved links:\n${unresolved.join('\n')}`);
});

test('the landing page does not scroll sideways on a phone', async () => {
    const widths = {};
    for (const js of [true, false]) {
        widths[js ? 'with JavaScript' : 'without JavaScript'] =
            await onPage('/', {width: PHONE_WIDTH, js},
                (page) => page.evaluate(() => document.documentElement.scrollWidth));
    }

    assert.deepEqual(widths, {'with JavaScript': PHONE_WIDTH, 'without JavaScript': PHONE_WIDTH});
});

test('the navbar links the API', async () => {
    const apiLinks = await onPage('/', {}, (page) => page
        .getByRole('navigation', {name: 'main navigation'})
        .getByRole('link', {name: 'API', exact: true})
        .evaluateAll((links) => links.map((link) => link.getAttribute('href'))));
    const currentOnApiPage = await onPage('/docs/api/', {},
        (page) => page.locator('.navbar-item.is-current').allTextContents());

    assert.deepEqual({apiLinks, currentOnApiPage},
        {apiLinks: ['/docs/api/'], currentOnApiPage: ['API']});
});

test('anchors from before the restructure still resolve', async () => {
    const idsByPage = new Map();
    const missing = [];
    for (const [urlPath, id] of LEGACY_ANCHORS) {
        if (!idsByPage.has(urlPath)) {
            idsByPage.set(urlPath, (await idsAndLinks(urlPath)).ids);
        }
        if (!idsByPage.get(urlPath).includes(id)) {
            missing.push(`${urlPath}#${id}`);
        }
    }

    assert.deepEqual(missing, []);
});

test('headings carry ids that match them', async () => {
    const missing = [];
    for (const [urlPath, id] of RENAMED_SECTIONS) {
        const sectionIds = await onPage(urlPath, {}, (page) => page
            .locator('main h2')
            .evaluateAll((headings) => headings.map((heading) => heading.id)));
        if (!sectionIds.includes(id)) {
            missing.push(`${urlPath}: no h2 has the id ${id}`);
        }
    }

    assert.deepEqual(missing, []);
});

test('in-production leads with the must-dos, then optional hardening', async () => {
    const firstSections = await onPage('/docs/in-production/', {}, (page) => page
        .locator('main h2')
        .evaluateAll((headings) => headings.slice(0, 2).map((heading) => heading.id)));
    const {orderedListSizes} = await sectionUnder('/docs/in-production/', 'before-you-turn-it-on');

    assert.deepEqual({firstSections, orderedListSizes},
        {firstSections: ['before-you-turn-it-on', 'optional-hardening'], orderedListSizes: [3]});
});

test('the configuration page leads with the settings people change', async () => {
    const firstSections = await onPage('/docs/configuration/', {}, (page) => page
        .locator('main h2')
        .evaluateAll((headings) => headings.slice(0, 2).map((heading) => heading.id)));

    assert.deepEqual(firstSections, ['settings-youre-likely-to-change', 'when-peekaboot-is-on']);
});

test('security sends the reader to the in-production checklist', async () => {
    const {links, lists} = await sectionUnder('/docs/security/', 'running-it-in-a-deployed-environment');

    assert.deepEqual(
        {linksTheChecklist: links.includes('/docs/in-production/#before-you-turn-it-on'), lists},
        {linksTheChecklist: true, lists: 0});
});

test('the configuration page links its property tables from the top', async () => {
    const linksAboveTheFirstSection = await onPage('/docs/configuration/', {}, (page) => page
        .locator('main > p:not(h2 ~ p) a[href]')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href'))));

    assert.ok(linksAboveTheFirstSection.includes('#properties'), '/docs/configuration/ links '
        + `${JSON.stringify(linksAboveTheFirstSection)} above its first section, want #properties`);
});

test('no page renders a checkbox', async () => {
    const checkboxesByPage = {};
    for (const urlPath of builtPages()) {
        const checkboxes = await onPage(urlPath, {},
            (page) => page.locator('input[type=checkbox]').count());
        if (checkboxes > 0) {
            checkboxesByPage[urlPath] = checkboxes;
        }
    }

    assert.deepEqual(checkboxesByPage, {});
});

test('the burger opens and closes the navbar menu on a phone', async () => {
    const closed = {menuShown: false, burgerActive: false, expanded: 'false'};
    const open = {menuShown: true, burgerActive: true, expanded: 'true'};

    await onPage('/', {width: PHONE_WIDTH}, async (page) => {
        const burger = page.locator('.navbar-burger');
        assert.deepEqual(await navbarMenuState(page), closed);
        await burger.click();
        assert.deepEqual(await navbarMenuState(page), open);
        await burger.click();
        assert.deepEqual(await navbarMenuState(page), closed);
    });
});

test('the burger draws three even bars in the middle of its button', async () => {
    const {bars, middle, buttonMiddle} = await onPage('/', {width: PHONE_WIDTH}, burgerDrawing);
    // Two bars lie on each other in the middle row, the pair Bulma turns into the cross.
    const rows = bars.filter((bar, i) => bars.findIndex(({top}) => top === bar.top) === i)
        .sort((one, other) => one.top - other.top);
    const gaps = rows.slice(1).map((row, i) => row.top - rows[i].bottom);

    const problems = [];
    if (rows.length !== 3) {
        problems.push(`${rows.length} bars, want 3`);
    }
    if (gaps.some((gap) => gap <= 0)) {
        problems.push(`bars overlap, the gaps are ${gaps.join(' and ')} px`);
    }
    if (Math.max(...gaps) - Math.min(...gaps) > 1) {
        problems.push(`uneven gaps, ${gaps.join(' and ')} px`);
    }
    if (!withinAPixel(middle, buttonMiddle)) {
        problems.push(`the bars are around ${middle.x},${middle.y}, `
            + `the button around ${buttonMiddle.x},${buttonMiddle.y}`);
    }
    assert.deepEqual(problems, []);
});

test('the open burger draws a cross in the middle of its button', async () => {
    const {bars, middle, buttonMiddle} = await onPage('/', {width: PHONE_WIDTH}, async (page) => {
        await page.locator('.navbar-burger').click();
        return burgerDrawing(page);
    });

    assert.deepEqual(bars.map(({turnedBy}) => turnedBy), [-45, 45]);
    assert.ok(withinAPixel(middle, buttonMiddle),
        `the cross is around ${middle.x},${middle.y}, `
        + `the button around ${buttonMiddle.x},${buttonMiddle.y}`);
});

test('the sidebar collapses behind a toggle on a phone', async () => {
    const headingTopLimit = 250;
    const toggleInPlace = {toggleShown: true, toggleAsWideAsMain: true, toggleControlsTheLinks: true};
    const collapsed = {...toggleInPlace, firstLinkShown: false, expanded: 'false'};
    const open = {...toggleInPlace, firstLinkShown: true, expanded: 'true'};

    await onPage(SIDEBAR_PAGE, {width: PHONE_WIDTH}, async (page) => {
        const toggle = page.locator('.pk-sidebar__toggle');
        assert.deepEqual(await sidebarState(page), collapsed);
        const headingTop = (await page.locator('main h1').boundingBox()).y;
        assert.ok(headingTop < headingTopLimit,
            `the h1 starts ${headingTop} px down the page, want under ${headingTopLimit}`);
        await toggle.click();
        assert.deepEqual(await sidebarState(page), open);
        await toggle.click();
        assert.deepEqual(await sidebarState(page), collapsed);
    });
});

test('the sidebar stays open on a phone without JavaScript', async () => {
    const {firstLinkShown, toggleShown} =
        await onPage(SIDEBAR_PAGE, {width: PHONE_WIDTH, js: false}, sidebarState);

    assert.deepEqual({firstLinkShown, toggleShown}, {firstLinkShown: true, toggleShown: false});
});

test('the sidebar shows no toggle on a desktop', async () => {
    const {firstLinkShown, toggleShown} =
        await onPage(SIDEBAR_PAGE, {width: DESKTOP_WIDTH}, sidebarState);

    assert.deepEqual({firstLinkShown, toggleShown}, {firstLinkShown: true, toggleShown: false});
});

test('the brand link is named Peekaboot once', async () => {
    const inNavbarBrand = await onPage('/', {}, (page) => page
        .getByRole('link', {name: 'Peekaboot', exact: true})
        .evaluateAll((links) => links.map((link) => Boolean(link.closest('.navbar-brand')))));

    assert.deepEqual(inNavbarBrand, [true]);
});

test('the burger names the menu it controls', async () => {
    const burger = await onPage('/', {}, (page) => page.evaluate(() => {
        const controls = document.querySelector('.navbar-burger').getAttribute('aria-controls');
        const menuHasThatId =
            Boolean(document.getElementById(controls)?.classList.contains('navbar-menu'));
        return {controls, menuHasThatId};
    }));

    assert.deepEqual(burger, {controls: 'navbar-menu', menuHasThatId: true});
});

test('the navbar marks the current page and section', async () => {
    const wrong = [];
    for (const urlPath of NAVBAR_CURRENT_PAGES) {
        const current = await onPage(urlPath, {}, (page) => page
            .locator('.navbar-item.is-current')
            .evaluateAll((items) => items.map((item) => ({
                href: item.getAttribute('href'),
                mark: item.getAttribute('aria-current'),
            }))));
        assert.ok(current.length > 0, `no navbar item is current on ${urlPath}`);
        for (const {href, mark} of current) {
            const wanted = href === urlPath ? 'page' : 'true';
            if (mark !== wanted) {
                wrong.push(`${urlPath}: the item to ${href} has aria-current ${mark}, want ${wanted}`);
            }
        }
    }

    assert.deepEqual(wrong, []);
});

test('the sidebar is a navigation landmark', async () => {
    const isTheSidebar = await onPage('/docs/api/', {}, (page) => page
        .getByRole('navigation', {name: 'Documentation', exact: true})
        .evaluateAll((landmarks) => landmarks.map((landmark) => landmark.matches('.pk-sidebar'))));

    assert.deepEqual(isTheSidebar, [true]);
});

test('heading anchors do not repeat the heading', async () => {
    const labels = await onPage('/docs/api/', {}, (page) => page
        .locator('.pk-heading-anchor')
        .evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute('aria-label'))));

    assert.ok(labels.length > 0, '/docs/api/ has no heading anchor');
    assert.deepEqual([...new Set(labels)], ['Link to this section']);
});

test('tables keep their semantics', async () => {
    let tableCount = 0;
    const broken = [];
    for (const urlPath of docPages()) {
        const tables = await onPage(urlPath, {}, contentTables);
        tableCount += tables.length;
        const off = tables.filter((table) => table.display !== 'table' || !table.inScrollBox);
        if (off.length > 0) {
            broken.push(`${urlPath}: ${off.length} of ${tables.length} tables, the first with `
                + `display ${off[0].display} ${off[0].inScrollBox ? 'in' : 'outside'} a scroll box`);
        }
    }

    assert.ok(tableCount > 0, 'no doc page has a table');
    assert.deepEqual(broken, []);
});

test('a table too wide for a phone scrolls inside a focusable box', async () => {
    const overflowing = (await onPage(WIDE_TABLES_PAGE, {width: PHONE_WIDTH}, tableBoxes))
        .filter((box) => box.overflows);

    assert.ok(overflowing.length > 0,
        `no table box on ${WIDE_TABLES_PAGE} overflows at ${PHONE_WIDTH} px`);
    assert.deepEqual(
        overflowing.map(({tabindex, role, label}) =>
            ({tabindex, role, labelled: Boolean(label?.trim())})),
        overflowing.map(() => ({tabindex: '0', role: 'group', labelled: true})));
});

test('a table that fits is no tab stop', async () => {
    const boxes = await onPage(NARROW_TABLE_PAGE, {width: DESKTOP_WIDTH}, tableBoxes);

    assert.ok(boxes.length > 0, `${NARROW_TABLE_PAGE} has no table box`);
    assert.deepEqual(boxes.map((box) => box.tabindex), boxes.map(() => null));
});

test('a table box joins and leaves the tab order as the window is resized', async () => {
    const plain = {overflows: false, tabindex: null, role: null, label: null};

    await onPage(WIDE_TABLES_PAGE, {width: PHONE_WIDTH}, async (page) => {
        const onAPhone = await tableBoxes(page);
        const onADesktop = await tableBoxesAtWidth(page, DESKTOP_WIDTH);
        const fittingOnADesktopOnly =
            onADesktop.filter((box, index) => !box.overflows && onAPhone[index].overflows);
        assert.ok(fittingOnADesktopOnly.length > 0, `no table box on ${WIDE_TABLES_PAGE} `
            + `overflows at ${PHONE_WIDTH} px and fits at ${DESKTOP_WIDTH} px`);
        assert.deepEqual(fittingOnADesktopOnly, fittingOnADesktopOnly.map(() => plain));
        assert.deepEqual(await tableBoxesAtWidth(page, PHONE_WIDTH), onAPhone);
    });
});

test('no doc page scrolls sideways on a phone', async () => {
    const tooWide = [];
    for (const js of [true, false]) {
        for (const urlPath of docPages()) {
            const overflow = await onPage(urlPath, {width: PHONE_WIDTH, js},
                (page) => sidewaysOverflow(page, PHONE_WIDTH));
            if (overflow) {
                tooWide.push(`${urlPath} ${js ? 'with' : 'without'} JavaScript: ${overflow}`);
            }
        }
    }

    assert.deepEqual(tooWide, []);
});

// The toolbar figure's geometry, in page pixels, for the displayed inset and the arrow.
function toolbarShotBoxes(page) {
    return page.locator('.pk-zoomed-shot').evaluate((figure) => {
        const box = (element) => {
            const {left, right, top, bottom, width} = element.getBoundingClientRect();
            return {left, right, top, bottom, width};
        };
        const shown = (element) => element.getClientRects().length > 0;
        const main = Array.from(figure.querySelectorAll('.pk-screenshot')).find(shown);
        const inset = Array.from(figure.querySelectorAll('img[src*="toolbar-bar"]')).find(shown);
        const svg = figure.querySelector('svg');
        const path = svg?.querySelector('path');
        const start = path?.getPointAtLength(0).matrixTransform(path.getScreenCTM());
        return {
            viewport: document.documentElement.clientWidth,
            figure: box(figure),
            main: box(main),
            inset: inset && box(inset),
            // The arrow's drawing space is the shot's own pixels, so its box must be the shot's.
            arrowSpace: svg && box(svg),
            arrow: path && {...box(path), shown: shown(path), startX: start.x, startY: start.y},
            // The crops are 2x, so half their declared width is the bar's run in the shot's own 1440 px.
            // The declared sizes, because a lazy image has no natural size before it loads.
            barRunShare: inset && inset.getAttribute('width') / 2 / main.getAttribute('width'),
        };
    });
}

test('the toolbar shot points at the bar', async () => {
    const MIN_MAGNIFICATION = 1.7;
    const problems = [];
    for (const width of [DESKTOP_WIDTH, PHONE_WIDTH]) {
        for (const js of [true, false]) {
            const where = `${width} px ${js ? 'with' : 'without'} JavaScript`;
            const {viewport, figure, main, inset, arrow, arrowSpace, barRunShare} =
                await onPage('/', {width, js}, toolbarShotBoxes);
            if (!inset || !arrow?.shown) {
                problems.push(`${where}: the inset or the arrow is missing`);
                continue;
            }
            const strip = main.top + 0.92 * (main.bottom - main.top);
            const magnification = inset.width / (barRunShare * main.width);
            if (inset.left < Math.max(figure.left, 0) || inset.right > Math.min(figure.right, viewport)
                || inset.top < figure.top || inset.bottom > strip) {
                problems.push(`${where}: the inset is not inside the figure above the toolbar strip`);
            }
            if (magnification < MIN_MAGNIFICATION) {
                problems.push(`${where}: the inset shows the bar ${magnification.toFixed(2)}x, `
                    + `want ${MIN_MAGNIFICATION}x or more`);
            }
            if (arrowSpace.left !== main.left || arrowSpace.right !== main.right
                || arrowSpace.top !== main.top
                || arrowSpace.bottom !== main.bottom) {
                problems.push(`${where}: the arrow is drawn in a box other than the shot's`);
            }
            if (arrow.startX < inset.left || arrow.startX > inset.right
                || arrow.startY < inset.top || arrow.startY > inset.bottom) {
                problems.push(`${where}: the arrow starts at ${arrow.startX}, ${arrow.startY}, `
                    + `outside the inset`);
            }
            if (arrow.bottom < strip) {
                problems.push(`${where}: the arrow ends at ${arrow.bottom}, above the toolbar strip`);
            }
        }
    }

    assert.deepEqual(problems, []);
});

test('the hero shot keeps its caption off the image', async () => {
    const gap = await onPage('/', {}, (page) => page.locator('.pk-hero-shot').evaluate((hero) => {
        const image = Array.from(hero.querySelectorAll('.pk-screenshot'))
            .find((candidate) => candidate.getClientRects().length > 0);
        return hero.querySelector('figcaption').getBoundingClientRect().top
            - image.getBoundingClientRect().bottom;
    }));

    assert.ok(gap >= 4, `the caption starts ${gap} px under the image`);
});

test('a blocked Plausible script leaves no page error', async () => {
    const page = await browser.newPage();
    try {
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        let blocked = 0;
        await page.route('**/js/pa-*', (route) => {
            blocked++;
            return route.abort();
        });
        await page.goto(site.origin + '/');

        assert.deepEqual({blocked, errors}, {blocked: 1, errors: []});
    } finally {
        await page.close();
    }
});
