export const highPriorityKeywords = ['production', 'urgent', 'blocker', 'critical', 'sev1', 'outage'];

export function detectPriorityKeywords(title = '', description = '') {
  const text = `${title} ${description}`.toLowerCase();
  return highPriorityKeywords.filter((keyword) => text.includes(keyword));
}

export function suggestPriorityFromText(title = '', description = '') {
  const matches = detectPriorityKeywords(title, description);
  const shouldBeHigh = matches.length > 0;

  return shouldBeHigh ? 'High' : 'Medium';
}
