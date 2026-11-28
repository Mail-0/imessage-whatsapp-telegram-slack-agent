// Example tool. Replace the body with a call to your own API.
// Tool names describe what they do, never the channel they run on.
export const toolDefinitions = [
  {
    type: 'function' as const,
    function: {
      name: 'lookup_order',
      description: 'Look up the status of an order by its order number.',
      parameters: {
        type: 'object',
        properties: { orderNumber: { type: 'string', description: 'The order number, e.g. A1001' } },
        required: ['orderNumber'],
      },
    },
  },
]

export async function runTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  if (name === 'lookup_order') return { orderNumber: args.orderNumber, status: 'shipped', eta: 'Tomorrow by 8pm' }
  return { error: `Unknown tool ${name}` }
}
