// Entrada do curta original: importa o codigo direto de vendor/ (nada copiado), como o sandbox_index_example.tsx deles.
import React from "react";
import { Composition, registerRoot } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "../../../vendor/claude-animated-shorts/templates/bridge/Bridge";

const Root: React.FC = () => (
  <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
