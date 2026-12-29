// Which section a CV heading names. Import uses it to find sections, and the
// editor uses it to say when a custom heading may not be recognised.

const HEADINGS = {
  summary: ['summary', 'profile', 'professional summary', 'career summary', 'about', 'about me', 'objective', 'career objective', 'personal statement', 'overview', 'personal profile'],
  exp: ['work experience', 'experience', 'professional experience', 'employment', 'employment history', 'work history', 'career history', 'practical experience', 'relevant experience', 'working experience'],
  edu: ['education', 'academic background', 'education and training', 'academic qualifications', 'qualifications', 'academic history'],
  skills: ['skills', 'technical skills', 'key skills', 'core skills', 'skills and abilities', 'competencies', 'core competencies', 'technologies', 'tech stack', 'skills and tools', 'tools and technologies'],
  projects: ['projects', 'personal projects', 'selected projects', 'side projects', 'key projects', 'academic projects'],
  certs: ['certifications', 'certificates', 'certification', 'licenses and certifications', 'licences and certifications', 'courses and certifications', 'certifications and courses', 'courses', 'training'],
  languages: ['languages', 'language skills', 'spoken languages', 'language'],
  volunteer: ['volunteer experience', 'volunteering', 'volunteer work', 'volunteer', 'community service', 'community involvement', 'volunteering and community'],
  awards: ['awards', 'achievements', 'awards and achievements', 'honours and awards', 'honors and awards', 'awards and honours', 'awards and honors', 'honours', 'honors', 'scholarships', 'awards and scholarships'],
  publications: ['publications', 'selected publications', 'papers', 'research publications', 'articles', 'publications and talks'],
  // Recognised so their content isn't mixed into the section before them,
  // but Linework has nowhere to put it.
  skip: ['references', 'referees', 'interests', 'hobbies', 'hobbies and interests', 'activities', 'extracurricular activities', 'leadership', 'memberships', 'additional information'],
}

function normalizeHeading(text) {
  let t = text.trim()
  if (/^([A-Za-z] )+[A-Za-z]:?$/.test(t)) t = t.replace(/ /g, '') // "E D U C A T I O N"
  return t
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// The section for a standard heading ("Projects", "Selected Projects"), or null.
export function matchHeading(text) {
  const name = normalizeHeading(text)
  return Object.keys(HEADINGS).find((key) => HEADINGS[key].includes(name)) ?? null
}

// The section for a standard heading with a note after it, such as
// "Projects (done using Claude Code)" or "Projects – open source", or null.
export function matchAnnotatedHeading(text) {
  const end = text.search(/[([|:,]|\s[–—-]\s/)
  return end > 0 ? matchHeading(text.slice(0, end)) : null
}

// The section for a short heading that ends like a standard one, such as
// "Software Testing Experience" or "Web Projects", or null. A guess, so import
// only uses it on lines styled as headings.
export function matchLooseHeading(text) {
  const name = normalizeHeading(text.split(/[([|:]/)[0]).split(' ')
  if (name.length > 5) return null
  if (name.some((word) => /^volunteer/.test(word))) return 'volunteer'
  const key = matchHeading(name.at(-1))
  return key === 'skip' ? null : key
}

// Advice for a custom heading, in the shape Field's `review` expects.
export function headingHints(sectionKey, standard, text) {
  if (!text.trim() || text.trim() === standard) return []
  if ((matchHeading(text) ?? matchAnnotatedHeading(text)) === sectionKey) return []
  return [
    {
      kind: 'heading',
      message: `An ATS may not recognise this heading. Start with “${standard}” and put anything extra in brackets after it.`,
    },
  ]
}
