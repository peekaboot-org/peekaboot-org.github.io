import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { BUILT, SITE_ROOT, builtPages, html, text } from './site.mjs';

const SITE_URL = 'https://www.peekaboot.org';

// What more than one page explains, written once under _includes/facts and included by each.
const FACTS = [
    {
        file: 'guard-credentials.md',
        phrase: 'else `peekaboot-admin`',
        pages: ['/docs/security/', '/docs/agents/'],
    },
    {
        file: 'guard-needs-a-password.md',
        phrase: 'startup stops until `peekaboot.security.password` is set',
        pages: ['/docs/security/', '/docs/troubleshooting/'],
    },
    {
        file: 'guard-lockout.md',
        phrase: 'lock each other out',
        pages: ['/docs/security/'],
    },
    {
        file: 'bind-values.md',
        phrase: 'sends the SQL with its literals masked and any recorded bind values unmasked',
        pages: ['/docs/security/', '/docs/traces/'],
    },
    {
        file: 'guard-refusal.md',
        phrase: 'An include cannot set the status',
        pages: ['/docs/security/', '/docs/api/'],
    },
    {
        file: 'storage-files.md',
        phrase: '| `traces.snapshot.jsonl` |',
        pages: ['/docs/configuration/', '/docs/security/'],
    },
    {
        file: 'local-run-disk.md',
        phrase: 'so traces survive a restart',
        pages: ['/docs/quick-start/', '/docs/traces/'],
    },
    {
        file: 'insights-stream-cap.md',
        phrase: 'At most 32',
        pages: ['/docs/api/', '/docs/insights/'],
    },
    {
        file: 'propagate-context.md',
        phrase: 'propagate-context: true',
        pages: ['/docs/traces/', '/docs/troubleshooting/'],
    },
    {
        file: 'error-page-accept.md',
        phrase: 'A bare `*/*`',
        pages: ['/docs/error-page/', '/docs/troubleshooting/'],
    },
    {
        file: 'trace-memory.md',
        phrase: '1.2 million entries',
        pages: ['/docs/traces/', '/docs/in-production/'],
    },
    {
        file: 'insights-memory.md',
        phrase: '138,960',
        pages: ['/docs/insights/', '/docs/in-production/'],
    },
    {
        file: 'server-recipe.md',
        phrase: 'Set the environment variable `PEEKABOOT_SECURITY_PASSWORD` from a secret.',
        pages: ['/docs/quick-start/', '/docs/in-production/', '/docs/configuration/'],
    },
    {
        file: 'generated-password.md',
        phrase: 'Password: unchanged since',
        pages: ['/docs/security/', '/docs/troubleshooting/'],
    },
];

function builtText(name) {
    return readFileSync(join(BUILT, name), 'utf8');
}

// Every built page as [path, read(path)], and llms.txt as it is.
function published(read) {
    return [
        ...builtPages().map((urlPath) => [urlPath, read(urlPath)]),
        ['/llms.txt', builtText('llms.txt')],
    ];
}

// A source file with its whitespace collapsed, since the pages wrap in the middle of a phrase.
function source(...segments) {
    const file = join(SITE_ROOT, ...segments);
    return existsSync(file) ? readFileSync(file, 'utf8').replace(/\s+/g, ' ') : '';
}

// A page's own content, without the navbar and the footer every page carries.
function mainContent(urlPath) {
    return /<main\b[^>]*>([\s\S]*)<\/main>/.exec(html(urlPath))?.[1] ?? '';
}

// A feature block of the landing page, from below its heading to the next heading.
function landingBlock(heading) {
    const block = new RegExp(`<h2[^>]*>${heading}</h2>([\\s\\S]*?)(?=<h2|</section>)`);
    const markup = block.exec(html('/'))?.[1] ?? '';
    return {markup, text: markup.replace(/<[^>]+>/g, '')};
}

// The size a PNG states in its IHDR chunk, the first chunk after the 8-byte signature.
function pngSize(file) {
    const header = readFileSync(file).subarray(0, 24);
    assert.equal(header.toString('latin1', 12, 16), 'IHDR', `${file} is not a PNG`);
    return `${header.readUInt32BE(16)}x${header.readUInt32BE(20)}`;
}

function images(urlPath) {
    return [...html(urlPath).matchAll(/<img\b[^>]*>/g)].map(([tag]) => {
        const attribute = (name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
        const declared = `${attribute('width') ?? '?'}x${attribute('height') ?? '?'}`;
        return {src: attribute('src'), declared};
    });
}

// The caption under a screenshot, as markup.
function screenshotCaption(urlPath, name) {
    const figure = html(urlPath).split('<figure')
        .find((markup) => markup.includes(`/${name}-light.png"`));
    return /<figcaption>([\s\S]*?)<\/figcaption>/.exec(figure ?? '')?.[1] ?? '';
}

test('built pages carry no unrendered Liquid or kramdown attribute', () => {
    const unrendered = /\{\{|\{%|\{:\s*#|\{#[a-z-]+\}/;
    const leaking = builtPages().filter((urlPath) => unrendered.test(html(urlPath)));

    assert.deepEqual(leaking, []);
});

// The product's release.yml rewrites the line starting "peekaboot_version: " with sed.
test('_config.yml keeps the version line the release job rewrites', () => {
    const versionLines = readFileSync(join(SITE_ROOT, '_config.yml'), 'utf8')
        .split('\n')
        .filter((line) => /^peekaboot_version: \d+\.\d+\.\d+$/.test(line));

    assert.equal(versionLines.length, 1);
});

test('only the site is published', () => {
    const published = ['test', 'README.md', 'serve.sh', 'Gemfile']
        .filter((name) => existsSync(join(BUILT, name)));

    assert.deepEqual(published, []);
});

test('the landing page, quick start and traces say a local run writes traces to disk', () => {
    const stated = ['/.peekaboot', 'unmasked', 'peekaboot.storage.traces.enabled'];
    const wrong = ['/', '/docs/quick-start/', '/docs/traces/'].flatMap((urlPath) => {
        const pageText = text(urlPath);
        return stated.filter((phrase) => !pageText.includes(phrase))
            .map((phrase) => `${urlPath} lacks "${phrase}"`);
    });

    assert.deepEqual(wrong, []);
});

// A local run journals what it records to disk, so "held in memory" understates what is kept.
test('no page says recorded data is held in memory', () => {
    const memoryOnly = published(text)
        .filter(([, content]) => content.includes('held in memory'))
        .map(([urlPath]) => `${urlPath} says "held in memory"`);

    assert.deepEqual(memoryOnly, []);
});

test('the landing page presents the HTTP API', () => {
    const api = landingBlock('HTTP API for agents and scripts');
    const dashboard = landingBlock('Dashboard');
    const missing = [
        ...['/peekaboot/api', 'OpenAPI']
            .filter((phrase) => !api.text.includes(phrase))
            .map((phrase) => `"${phrase}" in the API block`),
        ...['/docs/api/', '/docs/agents/', '/llms.txt']
            .filter((href) => !api.markup.includes(`href="${href}"`))
            .map((href) => `a link to ${href} in the API block`),
        ...['Overview', 'Insights', 'Lifecycle', 'Health', 'Traces', 'Meters', 'SQL Studio',
            'Environment', 'Flyway', 'Liquibase', 'Loggers', 'Config', 'Scheduled Tasks']
            .filter((tab) => !dashboard.text.includes(tab))
            .map((tab) => `"${tab}" in the Dashboard block`),
    ];

    assert.deepEqual(missing, []);
});

test('the landing page leads with an opened query', () => {
    const figure = mainContent('/').split('<figure')[1] ?? '';

    assert.ok(figure.includes('/trace-detail-sql-light.png"'), 'the first figure has the light shot');
    assert.ok(figure.includes('/trace-detail-sql-dark.png"'), 'the first figure has the dark shot');
});

test('the landing page shows before it installs', () => {
    const page = html('/');
    const headings = [...page.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map(([, heading]) => heading);
    const position = (heading) => page.search(new RegExp(`<h2[^>]*>${heading}</h2>`));
    const warning = page.indexOf('pk-callout--warning');

    assert.deepEqual(headings, ['Live demo', 'Traces with SQL queries', 'Dev toolbar', 'Error page',
        'Dashboard', 'Insights', 'HTTP API for agents and scripts', 'Add the dependency',
        'Off on a deployment']);
    assert.ok(position('HTTP API for agents and scripts') < warning
        && warning < position('Add the dependency'), 'the warning sits between the API and the dependency');
});

test('the demo section links the demo and its dashboard', () => {
    const demo = landingBlock('Live demo');

    assert.ok(demo.markup.includes('href="https://demo.peekaboot.org/"'), 'a link to the demo app');
    assert.ok(demo.markup.includes('href="https://demo.peekaboot.org/peekaboot/"'),
        'a link to the demo dashboard');
    assert.ok(demo.text.replace(/\s+/g, ' ').includes('Every hour its sample data resets'),
        'it says when the sample data resets');
});

test('each demo says its hourly reset drops the recorded traces and logs', () => {
    const text = landingBlock('Live demo').text.replace(/\s+/g, ' ');
    const llms = builtText('llms.txt');

    assert.equal(text.match(/drops the traces and logs it recorded/g)?.length, 2, 'both demo paragraphs');
    assert.equal(llms.match(/drops the traces and logs it recorded/g)?.length, 2, 'both llms.txt entries');
    assert.ok(text.includes("PetClinic's code is unchanged"), 'PetClinic: the code, not the setup, is unchanged');
    assert.ok(text.includes('dev toolbar') && text.includes('bind values') && text.includes('error page'),
        'PetClinic names what its demo setup turns on');
});

test('the demo section links the PetClinic demo and its dashboard', () => {
    const demo = landingBlock('Live demo');

    assert.ok(demo.markup.includes('href="https://petclinic.peekaboot.org/"'), 'a link to PetClinic');
    assert.ok(demo.markup.includes('href="https://petclinic.peekaboot.org/peekaboot/"'),
        'a link to its dashboard');
});

test('llms.txt names the PetClinic demo API', () => {
    assert.ok(builtText('llms.txt').includes('https://petclinic.peekaboot.org/peekaboot/api'));
});

test('the API page and llms.txt say what only the API serves', () => {
    const unread = /do not read[^.]*\./.exec(text('/docs/api/'))?.[0] ?? '';
    const description = /<meta name="description" content="([^"]*)">/.exec(html('/docs/api/'))[1];
    const llms = builtText('llms.txt');
    const wrong = [
        ...['index', 'OpenAPI document', 'log search', 'routes', 'error digest']
            .filter((endpoint) => !unread.includes(endpoint))
            .map((endpoint) => `/docs/api/ does not say the dashboard skips the ${endpoint}`),
        ...(description.includes('that the dashboard and the dev toolbar read')
            ? ['the description of /docs/api/ says the dashboard reads every endpoint'] : []),
        ...(llms.includes('the same data') ? ['llms.txt says "the same data"'] : []),
    ];

    assert.deepEqual(wrong, []);
});

test('the site publishes a sitemap, robots.txt and a 404 page', () => {
    const listed = [...builtText('sitemap.xml').matchAll(/<loc>([^<]*)<\/loc>/g)]
        .map(([, location]) => location)
        .sort();
    const pages = builtPages()
        .filter((urlPath) => urlPath !== '/404.html')
        .map((urlPath) => SITE_URL + urlPath);
    assert.deepEqual(listed, pages);

    const sitemapLine = `Sitemap: ${SITE_URL}/sitemap.xml`;
    assert.ok(builtText('robots.txt').includes(sitemapLine), `robots.txt lacks "${sitemapLine}"`);

    const notFoundPage = mainContent('/404.html');
    const missingFromNotFoundPage = ['Page not found', 'href="/"', 'href="/docs/quick-start/"']
        .filter((markup) => !notFoundPage.includes(markup));
    assert.deepEqual(missingFromNotFoundPage, []);
});

// Read from the files, since a lazy image the theme hides never loads in a browser.
test('every image declares its intrinsic size', () => {
    const wrong = builtPages().flatMap((urlPath) => images(urlPath)
        .map(({src, declared}) => ({src, declared, actual: pngSize(join(BUILT, src))}))
        .filter(({declared, actual}) => declared !== actual)
        .map(({src, declared, actual}) =>
            `${urlPath}: ${src} declares ${declared}, the file is ${actual}`));

    assert.deepEqual(wrong, []);
});

test('the revealed screenshot links the two opt-ins', () => {
    const caption = screenshotCaption('/docs/dashboard/', 'dashboard-environment-revealed');
    const wrong = [
        ...(caption.includes('href="/docs/security/#masking-opt-ins"')
            ? [] : [`the caption does not link the two opt-ins: ${caption}`]),
        ...(text('/docs/dashboard/').includes('safe to publish')
            ? ['/docs/dashboard/ says "safe to publish"'] : []),
    ];

    assert.deepEqual(wrong, []);
});

// A branch name in a link breaks when the branch is renamed. HEAD follows the default branch.
test('links into GitHub repositories use blob/HEAD', () => {
    const branchLink = /github\.com\/peekaboot-org\/[^"\s]*\/blob\/(?!HEAD\/)[^"\s)]*/g;
    const onABranch = published(html).flatMap(([urlPath, content]) =>
        [...content.matchAll(branchLink)].map(([link]) => `${urlPath}: ${link}`));

    assert.deepEqual(onABranch, []);
});

// The release job writes each release's notes as markdown, which the page renders itself.
test('the releases page renders the notes of every release', () => {
    const releases = html('/releases/');
    const unrendered = JSON.parse(source('_data', 'releases.json'))
        .flatMap(({version, notes}) => notes.split('\n')
            .filter((line) => line.startsWith('### '))
            .map((line) => line.slice(4))
            .filter((heading) => !new RegExp(`<h3[^>]*>${heading}</h3>`).test(releases))
            .map((heading) => `${version} lacks the heading "${heading}"`));

    assert.deepEqual(unrendered, []);
    assert.ok(!releases.includes('### '), '/releases/ shows markdown as text');
});

test('a single-sourced fact is written in one file', () => {
    const pages = readdirSync(join(SITE_ROOT, 'docs')).filter((name) => name.endsWith('.md'));
    const wrong = FACTS.flatMap(({file, phrase}) => [
        ...(source('_includes', 'facts', file).includes(phrase)
            ? [] : [`_includes/facts/${file} lacks "${phrase}"`]),
        ...pages
            .filter((name) => source('docs', name).includes(phrase))
            .map((name) => `docs/${name} repeats "${phrase}" of _includes/facts/${file}`),
    ]);

    assert.deepEqual(wrong, []);
});

test('each page that needs a fact renders it', () => {
    const missing = FACTS.flatMap(({file, phrase, pages}) => {
        const rendered = phrase.replace(/[`|]/g, '').trim();
        return pages
            .filter((urlPath) => !text(urlPath).includes(rendered))
            .map((urlPath) => `${urlPath} does not render "${rendered}" of ${file}`);
    });

    assert.deepEqual(missing, []);
});

// Markdown inside an HTML block that lacks markdown="1" reaches the page as typed.
test('included facts render as Markdown', () => {
    const codeAndTags = /<!--[\s\S]*?-->|<(script|style|pre|code)\b[\s\S]*?<\/\1>|<[^>]+>/g;
    const pages = [...new Set(FACTS.flatMap((fact) => fact.pages))];
    const wrong = pages.flatMap((urlPath) => {
        const prose = html(urlPath).replace(codeAndTags, '');
        return ['`', '**', '{%']
            .filter((markup) => prose.includes(markup))
            .map((markup) => {
                const at = prose.indexOf(markup);
                const around = prose.slice(Math.max(0, at - 40), at + 40).replace(/\s+/g, ' ');
                return `${urlPath} shows a literal ${markup} in "${around}"`;
            });
    });

    assert.deepEqual(wrong, []);
});

test("the guard's username rule is on both pages", () => {
    const missing = ['/docs/security/', '/docs/agents/'].flatMap((urlPath) =>
        ['lowercased', 'orders-service--admin']
            .filter((phrase) => !text(urlPath).includes(phrase))
            .map((phrase) => `${urlPath} lacks "${phrase}"`));

    assert.deepEqual(missing, []);
});

test('the traces page explains the statement controls', () => {
    const missing = ['Formatted', 'Hibernate', 'Substitute parameters', 'Copy SQL']
        .filter((phrase) => !text('/docs/traces/').includes(phrase))
        .map((phrase) => `/docs/traces/ lacks "${phrase}"`);
    if (!images('/docs/traces/').some(({src}) => src?.endsWith('/trace-detail-sql-light.png'))) {
        missing.push('/docs/traces/ lacks the trace-detail-sql shot');
    }

    assert.deepEqual(missing, []);
});

test('the bind values fact stays in its bullet on the traces page', () => {
    const item = /<li>((?:(?!<\/li>)[\s\S])*Bind parameters are listed[\s\S]*?)<\/li>/.exec(html('/docs/traces/'))?.[1] ?? '';

    assert.ok(item.includes('Substitute parameters puts them'), 'the bullet goes on after the fact');
    assert.ok(!item.includes('<p>'), 'the bullet is one paragraph');
});

test('every key the settings summary names has a reference row', () => {
    const page = readFileSync(join(SITE_ROOT, 'docs', 'configuration.md'), 'utf8');
    const summary = /\{#settings-youre-likely-to-change\}([\s\S]*?)\n## /.exec(page)?.[1] ?? '';
    const keys = [...new Set([...summary.matchAll(/`(peekaboot\.[a-z0-9.-]+)/g)].map(([, key]) => key))];
    const reference = page.slice(page.indexOf('{#properties}'));
    const missing = keys.filter((key) => !reference.includes(`| \`${key}\` |`));

    assert.ok(keys.length >= 8, `the settings summary names ${keys.length} keys, want 8`);
    assert.deepEqual(missing, []);
});

test('the toolbar zoom is decorative', () => {
    const figure = mainContent('/').split('<figure').find((markup) => markup.includes('pk-zoomed-shot')) ?? '';
    const bars = [...figure.matchAll(/<img\b[^>]*toolbar-bar[^>]*>/g)].map(([tag]) => tag);

    assert.equal(bars.length, 2, 'the figure has the light and the dark crop');
    assert.deepEqual(bars.filter((tag) => !tag.includes(' alt=""')), []);
    assert.ok(figure.includes('<svg') && /<svg\b[^>]*aria-hidden="true"/.test(figure),
        'the arrow is hidden from assistive technology');

    const docs = html('/docs/dev-toolbar/');
    assert.ok(!docs.includes('pk-zoomed-shot') && !docs.includes('toolbar-bar'),
        'the docs page keeps the plain shot');
});

// The id is in _config.yml, and the relative path keeps the script on the site's own host.
test("every page loads Plausible from the site's own host", () => {
    const config = readFileSync(join(SITE_ROOT, '_config.yml'), 'utf8');
    const script = /^plausible_script: (\/js\/pa-[\w-]+\.js)$/m.exec(config)?.[1];
    assert.ok(script, '_config.yml names no plausible_script path');

    const wrong = builtPages().filter((urlPath) => {
        const page = html(urlPath);
        return page.split(`<script async src="${script}"></script>`).length !== 2
            || !page.includes('plausible.init({ endpoint: "/api/event" })');
    });

    assert.deepEqual(wrong, []);
});

test('the preview loads no Plausible', () => {
    const head = source('_includes', 'head.html');
    const production = /\{% if jekyll\.environment == "production" %\}(.*?)\{% endif %\}/.exec(head);
    const elsewhere = head.replace(production?.[0] ?? '', '');

    assert.ok(production?.[1].includes('site.plausible_script'), 'the script is for production only');
    assert.ok(production[1].includes('plausible.init('), 'the init is for production only');
    assert.ok(!/plausible/i.test(elsewhere), 'nothing of Plausible is outside the condition');
});

test('the footer links the privacy page', () => {
    const missing = builtPages().filter((urlPath) =>
        !/<footer\b(?:(?!<\/footer>)[\s\S])*href="\/privacy\/"/.test(html(urlPath)));

    assert.deepEqual(missing, []);
});

test('the privacy page names what the site records', () => {
    const content = mainContent('/privacy/').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
    const missing = ['Plausible', 'no cookies', '25 months', '30 days', 'Cloudflare', 'GitHub',
        'Hetzner'].filter((phrase) => !content.includes(phrase));

    assert.ok(html('/privacy/').includes('<title>Privacy policy · Peekaboot</title>'));
    assert.deepEqual(missing, []);
});

// The text under one h2 of the privacy page, so a phrase in another section does not count.
function privacySection(heading) {
    const section = new RegExp(`<h2>${heading}</h2>([\\s\\S]*?)(?=<h2>|</main>)`);
    return (section.exec(html('/privacy/'))?.[1] ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
}

test('the privacy page names what each recipient gets', () => {
    const wanted = {
        'Plausible': ['time you spend on a page', 'how far you scroll', 'links to other sites',
            'file downloads', 'address of the link'],
        'Hosting and server logs': ['referring page', 'country', 'Cloudflare'],
        'GitHub': ['address of the requested page or file',
            'technical headers for caching, compression and partial downloads',
            'sees our server as the sender',
            'no IP address, user agent, referring page, country or cookies'],
    };
    const missing = Object.entries(wanted).flatMap(([heading, phrases]) => phrases
        .filter((phrase) => !privacySection(heading).includes(phrase))
        .map((phrase) => `"${heading}" lacks "${phrase}"`));

    assert.deepEqual(missing, []);
});

// Cloudflare rewrites addresses in HTML, which hides them from a visitor without JavaScript.
test('Cloudflare leaves the contact address as it is', () => {
    const exempt = /<h2>Who is responsible<\/h2>(?:(?!<h2>)[\s\S])*<!--email_off-->\s*<p>(?:(?!<\/p>)[\s\S])+<\/p>\s*<!--\/email_off-->/;

    const contact = exempt.exec(html('/privacy/'))?.[0] ?? '';
    assert.ok(contact.includes('Raphael Vullriede'), 'the exempt block names the controller');
    assert.ok(contact.includes('<a href="mailto:raphael@peekaboot.org">raphael@peekaboot.org</a>'),
        'the exempt block links the address');
});

// A basis for processing would say that GitHub gets personal data.
test('the GitHub section claims no legal basis', () => {
    assert.ok(!privacySection('GitHub').includes('legitimate interest'));
});

test('no page shows a placeholder for the controller', () => {
    const unfilled = published(html)
        .filter(([, content]) => content.includes('CONTROLLER_DETAILS'))
        .map(([urlPath]) => urlPath);

    assert.deepEqual(unfilled, []);
});
