import { defineContentConfig, defineCollection, z } from '@nuxt/content'

export default defineContentConfig({
  collections: {
    post: defineCollection({
      type: 'page',
      source: 'post/**/*.md',
      schema: z.object({
        title: z.string(),
        description: z.string().optional(),
        image: z.string().optional(),
        date: z.coerce.date(),
        created_at: z.string().optional(),
        // Nuxt stores date fields without their time; normalized ISO text preserves update order.
        updated_at: z.string(),
        category: z.string().optional(),
        tags: z.array(z.string()).default([]),
        draft: z.boolean().default(false),
        audio: z.enum(['es-CL', 'es-MX', 'en-US']).optional(),
        audio_version: z.string().optional(),
        featured: z.boolean().default(false),
        show_comments: z.boolean().default(false),
        enable_comments: z.boolean().default(false),
      }),
    }),
    portfolio: defineCollection({
      type: 'page',
      source: 'portfolio/**/*.md',
      schema: z.object({
        title: z.string(),
        description: z.string().optional(),
        date: z.coerce.date().optional(),
        created_at: z.string().optional(),
        updated_at: z.string().optional(),
        status: z.string().optional(),
        featured: z.boolean().default(false),
        tags: z.array(z.string()).default([]),
        stack: z.array(z.string()).default([]),
        order: z.number().optional(),
      }),
    }),
  },
})
