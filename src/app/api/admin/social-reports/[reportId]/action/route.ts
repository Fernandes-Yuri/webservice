import { moderationRoute } from '@/lib/moderation-route'

export async function POST(request: Request, context: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await context.params
  return moderationRoute(request, 'report-action', reportId)
}
