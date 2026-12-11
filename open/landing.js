function parseLink(search) {
    const query = search.replace(/^\?/, '').split('#', 1)[0];
    if (query.length + 'anylink://open?'.length > 4096) throw new Error('Link is too long.');
    const params = new Map();
    for (const pair of query.split('&')) {
        if (!pair) continue;
        const equals = pair.indexOf('=');
        if (equals < 0) throw new Error('Invalid link parameter.');
        const decode = value => decodeURIComponent(value.replace(/\+/g, '%2B'));
        let key;
        let value;
        try {
            key = decode(pair.slice(0, equals));
            value = decode(pair.slice(equals + 1));
        } catch {
            throw new Error('Invalid link encoding.');
        }
        if (params.has(key)) throw new Error('Duplicate link parameter.');
        params.set(key, value);
    }
    if (params.has('v') && params.get('v') !== '1') throw new Error('Unsupported link version.');
    const field = (name, alias) => {
        if (params.has(name) && params.has(alias)) throw new Error('Duplicate link parameter.');
        return params.get(name) ?? params.get(alias);
    };
    const ams = field('ams', 'version');
    const repoName = field('repo', 'repo_name');
    const repo = repoName === 'demo' ? 'anyscript-demos' : repoName;
    const repoVersion = params.get('repo_version');
    const target = params.get('target');
    if (ams !== undefined && !/^\d+\.\d+(?:\.\d+)?$/.test(ams)) throw new Error('Invalid AnyBody version.');
    if (repo !== 'ammr' && repo !== 'anyscript-demos') throw new Error('Unsupported model repository.');
    if (repoVersion !== undefined && !/^\d+(?:\.\d+){0,3}(?:-[A-Za-z0-9.-]+)?$/.test(repoVersion)) {
        throw new Error('Invalid model repository version.');
    }
    if (!target || [...target].length > 1024 || /[\x00-\x1f\x7f-\x9f\\:]/.test(target) ||
        target.startsWith('/') || !/\.(?:any|anyproj|anyset)$/i.test(target) ||
        target.split('/').some(part => !part || part === '.' || part === '..')) {
        throw new Error('Invalid model file path.');
    }
    return { ams, repo, repoVersion, target };
}

function buildSchemeUrl(request) {
    const fields = [['v', '1']];
    if (request.ams) fields.push(['ams', request.ams]);
    fields.push(['repo', request.repo]);
    if (request.repoVersion) fields.push(['repo_version', request.repoVersion]);
    fields.push(['target', request.target]);
    return 'anylink://open?' + fields.map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&');
}

function githubUrl(request) {
    if (request.repo !== 'ammr') return null;
    const ref = 'master';
    return `https://github.com/AnyBody/ammr/blob/${encodeURIComponent(ref)}/${request.target.split('/').map(encodeURIComponent).join('/')}`;
}

function startLanding(doc, win) {
    const fallback = doc.getElementById('fallback');
    const status = doc.getElementById('status');
    try {
        const request = parseLink(win.location.search);
        const github = githubUrl(request);
        if (github) {
            const link = doc.getElementById('github-link');
            link.href = github;
            link.hidden = false;
        }
        if (new URLSearchParams(win.location.search).get('reason') === 'not-installed') {
            status.textContent = 'AnyBody is not installed. Download it to open this model.';
            fallback.hidden = false;
            return;
        }
        let opened = false;
        win.addEventListener('blur', () => { opened = true; }, { once: true });
        doc.addEventListener('visibilitychange', () => {
            if (doc.hidden) opened = true;
        });
        status.textContent = 'Opening the model in AnyBody…';
        win.location.href = buildSchemeUrl(request);
        win.setTimeout(() => {
            if (!opened) {
                status.textContent = 'If the model did not open, install AnyBody or start a trial.';
                fallback.hidden = false;
            }
        }, 1500);
    } catch (error) {
        status.textContent = error.message;
    }
}

if (typeof module !== 'undefined') module.exports = { parseLink, buildSchemeUrl, githubUrl, startLanding };
if (typeof document !== 'undefined') startLanding(document, window);
