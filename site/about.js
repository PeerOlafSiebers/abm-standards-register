// Content of the About dialog (opened from the footer, or via #about). Edit ABOUT to change names, licence or links.
const ABOUT = {
  maintainer: 'Peer-Olaf Siebers', citeAuthor: 'Siebers, P.-O.',
  emailUser: 'posiebers', emailHost: 'gmail.com',   // kept in two parts and revealed on click, so scrapers do not harvest the address
  licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/', legalUrl: 'https://creativecommons.org/licenses/by/4.0/legalcode',
  repo: 'https://github.com/peerolafsiebers/abm-standards-register', site: 'https://peerolafsiebers.github.io/abm-standards-register/'
};
function renderAbout(info) {
  const L = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
  const f = typeof suggestUrl === 'function' ? suggestUrl() : '', g = typeof issueUrl === 'function' ? issueUrl() : '';
  const year = (info.built || '').slice(0, 4) || new Date().getFullYear();
  const help = [f && `${L(f, 'the suggestion form')} (no account needed)`, g && `${L(g, 'a GitHub issue')}`].filter(Boolean).join(' or ');
  return `<article class="card"><div class="ch"><div class="chh"><div><h2>About this register</h2><p class="nm">What it is, how far to trust it, and how to help</p></div></div></div>
<div class="cb one"><div class="cm">
<h4>What this is</h4><p>A searchable register of ${info.count} documentation, reporting and reproducibility standards for agent-based modelling and simulation. It covers standards written for ABMs, such as ODD, and general standards from neighbouring fields such as health research, machine learning and open science. Its aim is to help you decide which standards to use, and which you can skip.</p>
<h4>How far to trust it</h4><p>This is an <b>unverified prototype</b>, developed with support from Claude, an AI assistant made by Anthropic. ${info.unverified} of ${info.count} entries are not yet independently verified. A review of the data has already found and corrected errors, so treat each unverified entry as a lead to check against the original source before you cite it.</p>
<p><b>Verified</b>: details independently checked. <b>Unverified</b>: carried over or added without a check. <b>Check</b>: corrected after an automated extraction and waiting for a re-check.</p>
<h4>Where the data comes from</h4><p>Each card shows its provenance and verification status under More details. Citation counts are collected manually, because Google Scholar does not allow scraping, and are updated once a year. The site was last built on ${esc(info.built || 'an unknown date')}.</p>
${help ? `<h4>Help improve it</h4><p>Spotted a mistake, or know a standard that is missing? Use ${help}. A maintainer checks the source before anything changes, and suggested changes stay marked Unverified until they have been checked.</p>` : ''}
<h4>How to cite the register</h4><div class="ref">${esc(ABOUT.citeAuthor)} (${esc(year)}). ABM Documentation Standards Register [Online register]. ${esc(ABOUT.site)}</div><p class="mt">To cite a standard itself, use the reference on its card.</p>
<h4>Maintainer, licence and privacy</h4><p><b>Maintainer:</b> ${esc(ABOUT.maintainer)}. <b>Contact:</b> ${f ? `${L(f, 'suggestion form')} or ` : ''}<a href="#" data-reveal>show email address</a></p>
<p><b>Licence:</b> the content and data of this register are licensed under ${L(ABOUT.licenceUrl, ABOUT.licence)} (${L(ABOUT.legalUrl, 'full legal code')}). You may share and adapt them, with attribution. Source: ${L(ABOUT.repo, 'GitHub repository')}.</p>
<p><b>Privacy:</b> this site is hosted on GitHub Pages. The suggestion form is processed by Google Forms; an email address is optional and used only to reply to you.</p>
</div></div></article>`;
}
function revealEmail(el) {                      // replaces the "show email address" link with a mailto link
  const addr = ABOUT.emailUser + '@' + ABOUT.emailHost;
  el.outerHTML = `<a href="mailto:${addr}">${addr}</a>`;
}
