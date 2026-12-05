// Feedback settings. Leave formUrl empty to hide the Google Form link (the GitHub link still shows).
// Google Form setup: create the form, open "Get pre-filled link", fill the fields with any text, then copy
// the field ids (entry.123456789) from the generated link into `entry` below.
const FEEDBACK = {
  formUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSeSLnMWi5IRf9V17-BqfB_tn7cfhbOfeeq5PGGGR0yeUbZTmw/viewform',                                   // e.g. https://docs.google.com/forms/d/e/XXXXXXXX/viewform
  entry: { about: 'entry.770532630', kind: 'entry.1468463175' },                // e.g. { about: 'entry.123456789', kind: 'entry.987654321' }
  kindCorrect: 'Correct an entry',               // must match the form's multiple-choice option text exactly
  issuesUrl: 'https://github.com/peerolafsiebers/abm-standards-register/issues/new'
};
function suggestUrl(r) {                         // Google Form link, prefilled for entry r (or blank for a general message)
  if (!FEEDBACK.formUrl) return '';
  const q = ['usp=pp_url'];
  if (r && FEEDBACK.entry.about) q.push(FEEDBACK.entry.about + '=' + encodeURIComponent(r.id + ' ' + r.short));
  if (r && FEEDBACK.entry.kind) q.push(FEEDBACK.entry.kind + '=' + encodeURIComponent(FEEDBACK.kindCorrect));
  return FEEDBACK.formUrl + (FEEDBACK.formUrl.includes('?') ? '&' : '?') + q.join('&');
}
function issueUrl(r) {                           // GitHub issue with title and body prefilled
  if (!FEEDBACK.issuesUrl) return '';
  const title = r ? `Edit suggestion: ${r.id} ${r.short}` : 'Suggestion or question';
  const body = r ? `**Entry:** ${r.id} ${r.short}\n\n**What should change?**\n\n**Source (link or DOI):**\n`
                 : `**Message:**\n\n**Source (link or DOI), if suggesting a new standard:**\n`;
  return FEEDBACK.issuesUrl + '?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
}
