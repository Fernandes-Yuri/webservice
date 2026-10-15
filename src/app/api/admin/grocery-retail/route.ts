import { groceryRetailRoute } from '@/lib/grocery-retail-route'
export const GET = (request: Request) => groceryRetailRoute(request, 'list')
export const PUT = (request: Request) => groceryRetailRoute(request, 'save')
