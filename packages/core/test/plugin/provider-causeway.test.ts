import { describe, expect } from "bun:test"
import { Effect } from "effect"
import { Catalog } from "@opencode-ai/core/catalog"
import { PluginV2 } from "@opencode-ai/core/plugin"
import { ProviderPlugins } from "@opencode-ai/core/plugin/provider"
import { CausewayPlugin } from "@opencode-ai/core/plugin/provider/causeway"
import { ProviderV2 } from "@opencode-ai/core/provider"
import { expectPluginRegistered, it, model, provider } from "./provider-helper"

describe("CausewayPlugin", () => {
  it.effect("is registered so causeway behavior can be applied", () =>
    Effect.sync(() =>
      expectPluginRegistered(
        ProviderPlugins.map((item) => item.id),
        "causeway",
      ),
    ),
  )

  it.effect("leaves sibling providers untouched", () =>
    Effect.gen(function* () {
      const plugin = yield* PluginV2.Service
      const catalog = yield* Catalog.Service
      yield* plugin.add(CausewayPlugin)
      const transform = yield* catalog.transform()
      yield* transform((catalog) => {
        // A co-resident OpenAI-compatible provider (same SDK package as causeway).
        // Matching by id, not api.package, must leave this provider's headers empty.
        const sibling = provider("deepinfra", {
          api: { type: "aisdk", package: "@ai-sdk/openai-compatible" },
        })
        catalog.provider.update(sibling.id, (item) => {
          item.api = sibling.api
        })
      })

      expect((yield* catalog.provider.get(ProviderV2.ID.make("deepinfra"))).request.headers).toEqual({})
    }),
  )

  it.effect("leaves the causeway provider's existing headers exactly as-is (T6b will extend this)", () =>
    Effect.gen(function* () {
      const plugin = yield* PluginV2.Service
      const catalog = yield* Catalog.Service
      yield* plugin.add(CausewayPlugin)
      const transform = yield* catalog.transform()
      yield* transform((catalog) => {
        const causeway = provider("causeway", {
          api: { type: "aisdk", package: "@ai-sdk/openai-compatible" },
          request: { headers: { Existing: "value" }, body: {} },
        })
        catalog.provider.update(causeway.id, (item) => {
          item.api = causeway.api
          item.request = causeway.request
        })
      })

      expect((yield* catalog.provider.get(ProviderV2.ID.make("causeway"))).request.headers).toEqual({
        Existing: "value",
      })
    }),
  )

  it.effect("creates no SDK for the bundled openai-compatible package", () =>
    Effect.gen(function* () {
      const plugin = yield* PluginV2.Service
      yield* plugin.add(CausewayPlugin)

      const result = yield* plugin.trigger(
        "aisdk.sdk",
        {
          model: model("causeway", "anthropic/claude-haiku-4-5"),
          package: "@ai-sdk/openai-compatible",
          options: { name: "causeway" },
        },
        {},
      )
      expect(result.sdk).toBeUndefined()
    }),
  )
})
