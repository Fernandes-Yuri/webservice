import { groceryEditorialRoute } from '@/lib/grocery-editorial-route'
type Context = { params: Promise<{ id: string }> }
export async function GET(request: Request, context: Context) {
  return groceryEditorialRoute(request, 'get', (await context.params).id)
}
export async function PUT(request: Request, context: Context) {
  return groceryEditorialRoute(request, 'save', (await context.params).id)
}
