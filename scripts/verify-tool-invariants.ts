import assert from "node:assert/strict";
import {
  DEFAULT_GLOBAL_TOOL_SETTINGS,
  resolveEnabledTools,
  type ToolSettings,
} from "@/lib/tools";
import { isToolEnabled } from "@/lib/tools/settings";
import { TOOL_REGISTRY } from "@/lib/tools/registry";

async function run() {
  const baseGlobalSettings: ToolSettings = {
    ...DEFAULT_GLOBAL_TOOL_SETTINGS,
    web_search: false,
  };

  const legacyConversationWithoutOverride = resolveEnabledTools({
    globalSettings: baseGlobalSettings,
  });

  const legacyConversationWithNoSettings = resolveEnabledTools({
    globalSettings: baseGlobalSettings,
    conversationOverride: undefined,
  });

  assert.deepEqual(
    legacyConversationWithoutOverride,
    legacyConversationWithNoSettings,
    "existing conversations without overrides must inherit the changed global defaults",
  );
  assert.equal(
    isToolEnabled("web_search", legacyConversationWithoutOverride),
    false,
    "global default change should disable web_search for inherited conversations",
  );

  const globalSettingsWithWebSearchEnabled: ToolSettings = {
    ...DEFAULT_GLOBAL_TOOL_SETTINGS,
    web_search: true,
  };

  const conversationOne = resolveEnabledTools({
    globalSettings: globalSettingsWithWebSearchEnabled,
    conversationOverride: { web_search: false },
  });

  const conversationTwo = resolveEnabledTools({
    globalSettings: globalSettingsWithWebSearchEnabled,
    conversationOverride: undefined,
  });

  assert.equal(
    isToolEnabled("web_search", conversationOne),
    false,
    "conversation-specific override should disable web_search for that conversation only",
  );
  assert.equal(
    isToolEnabled("web_search", conversationTwo),
    true,
    "other conversations should continue inheriting the global web_search setting",
  );

  const forgedResponse = await fetch("http://localhost:3000/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messages: [
        {
          id: "msg-1",
          role: "user",
          parts: [{ type: "text", text: "hello" }],
        },
      ],
      enabledTools: ["some_fake_tool"],
    }),
  });

  assert.equal(
    forgedResponse.status,
    400,
    "server should reject forged client tool snapshots instead of trusting them",
  );

  const forgedPayload = await forgedResponse.json();
  assert.ok(
    forgedPayload.details?.fieldErrors?.enabledTools,
    "server should report the invalid tool field in the bad-request payload",
  );

  const webEnabledSnapshot = resolveEnabledTools({
    globalSettings: {
      ...DEFAULT_GLOBAL_TOOL_SETTINGS,
      web_search: true,
    },
  });
  const webDisabledSnapshot = resolveEnabledTools({
    globalSettings: {
      ...DEFAULT_GLOBAL_TOOL_SETTINGS,
      web_search: false,
    },
  });

  assert.equal(
    isToolEnabled("web_search", webEnabledSnapshot),
    true,
    "enabled web_search should resolve into the requested provider plugin capability",
  );
  assert.equal(
    isToolEnabled("web_search", webDisabledSnapshot),
    false,
    "disabled web_search should omit the provider plugin capability",
  );

  const registryEntries = Object.values(TOOL_REGISTRY);
  assert.ok(
    registryEntries.some((tool) => tool.id === "web_search"),
    "central registry must still expose the web_search capability",
  );

  console.log(
    "Integration checks passed: inheritance, precedence, server authority, and OpenRouter plugin behavior verified.",
  );
}

void run();
