import { Effect } from "effect"
import { PluginV2 } from "../../plugin"
import { ProviderV2 } from "../../provider"

export const CausewayPlugin = PluginV2.define({
  id: PluginV2.ID.make("causeway"),
  effect: Effect.gen(function* () {
    return {
      "catalog.transform": Effect.fn(function* (evt) {
        for (const item of evt.provider.list()) {
          // Scope strictly by provider id, never by api.package: Causeway ships on the
          // bundled @ai-sdk/openai-compatible SDK, so a package filter would leak into
          // every sibling OpenAI-compatible provider (deepinfra/venice/…). See T6b.
          if (item.provider.id !== ProviderV2.ID.make("causeway")) continue
          evt.provider.update(item.provider.id, () => {
            // No-op scaffold (T4). T6b populates this with the outbound app-attribution
            // header, e.g. provider.request.headers["X-Causeway-App"] = "opencode".
          })
        }
      }),
      "aisdk.sdk": Effect.fn(function* (evt) {
        // No dedicated SDK: Causeway uses the bundled OpenAICompatible plugin via
        // @ai-sdk/openai-compatible. Guard a hypothetical @causeway/ai-sdk-provider so
        // this compiles with zero new deps and never shadows the compatible path.
        if (evt.package !== "@causeway/ai-sdk-provider") return
      }),
    }
  }),
})
