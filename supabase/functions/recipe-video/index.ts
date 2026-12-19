// One real YouTube video per recipe, from the YouTube Data API (never from the AI).
// Cached on the recipe for 30 days. No result means the UI hides the section.
import { admin, fail, json, serve } from '../_shared/http.ts'

const KEY = Deno.env.get('YOUTUBE_API_KEY') ?? ''
const MONTH = 30 * 24 * 3600 * 1000

serve(async (req) => {
  const { recipe_id } = await req.json().catch(() => ({}))
  if (typeof recipe_id !== 'string') return fail('recipe_id required')
  const { data: r } = await admin.from('recipes').select('id,title,lang,video_id,video_title,video_checked_at').eq('id', recipe_id).maybeSingle()
  if (!r) return fail('not_found', 404)
  if (r.video_checked_at && Date.now() - new Date(r.video_checked_at).getTime() < MONTH) {
    return json({ video_id: r.video_id, video_title: r.video_title })
  }
  if (!KEY) return json({ video_id: null, video_title: null })

  const q = r.lang === 'el' ? `${r.title} συνταγή` : `${r.title} recipe`
  const url = new URL('https://www.googleapis.com/youtube/v3/search')
  url.search = new URLSearchParams({
    part: 'snippet', q, type: 'video', maxResults: '3', videoEmbeddable: 'true', safeSearch: 'strict',
    relevanceLanguage: r.lang, regionCode: 'GR', key: KEY,
  }).toString()
  const res = await fetch(url)
  if (!res.ok) {
    console.error('youtube', res.status, (await res.text()).slice(0, 200))
    return json({ video_id: null, video_title: null }) // quota or key problem: hide, don't cache
  }
  const j = await res.json()
  const item = (j.items ?? []).find((i: { id?: { videoId?: string } }) => i.id?.videoId)
  const video_id = item?.id?.videoId ?? null
  const video_title = item?.snippet?.title ? decodeEntities(item.snippet.title) : null
  await admin.from('recipes').update({ video_id, video_title, video_checked_at: new Date().toISOString() }).eq('id', recipe_id)
  return json({ video_id, video_title })
})

function decodeEntities(s: string) {
  return s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
}
