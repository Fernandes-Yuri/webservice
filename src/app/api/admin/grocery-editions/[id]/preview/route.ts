import { groceryEditorialRoute } from '@/lib/grocery-editorial-route'
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return groceryEditorialRoute(request, 'preview', (await context.params).id)
}
