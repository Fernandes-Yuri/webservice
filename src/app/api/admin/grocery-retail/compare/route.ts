import { groceryRetailRoute } from '@/lib/grocery-retail-route'
export const POST = (request: Request) => groceryRetailRoute(request, 'compare')
