import { RETIRED_IDS } from '../src/routes.ts'

const retired = [...RETIRED_IDS, 'arena-3d-', 'exam-mastery']
export const hasRetiredId = text => retired.some(id => text.includes(id))

// The creator's bio and verbatim work can discuss tests in their own words.
export function siteCopy(html, path) {
  let copy = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
  if (path.startsWith('/creators/') && path !== '/creators/')
    copy = copy.replace(/<p class="lede">[\s\S]*?<\/p>/, '').replace(/<meta [^>]*description[^>]*>/g, '')
  if (path.startsWith('/prompts/') && path !== '/prompts/')
    copy = copy.replace(/<article class="workflow-body"[^>]*>[\s\S]*?<\/article>/, '')
      .replace(/<pre data-raw-prompt>[\s\S]*?<\/pre>/, '')
  return copy
}
