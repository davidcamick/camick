export const PROJECT_TYPES = ['Sports', 'Nightlife & live music', 'Faith & community', 'Something else'];

export function buildProjectInquiry({ type, date = '', location = '', details = '' }, email) {
  const project = PROJECT_TYPES.includes(type) ? type : 'Something else';
  const subject = `Project inquiry — ${project}`;
  const body = [
    'Hi David,', '',
    `I’m interested in a ${project.toLowerCase()} film.`, '',
    `Date / timing: ${date.trim() || 'Still figuring it out'}`,
    `Location: ${location.trim() || 'To be confirmed'}`, '',
    details.trim() || 'Here’s what I have in mind:', '',
    'Could we talk about availability and next steps?',
  ].join('\n');
  return { subject, body, href: `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
}
