// Entrada do curta deste projeto. A cena fica em cena3d/ (copia do modelo original, feita para ser editada).
import React from "react";
import { Composition, registerRoot } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./cena3d/Bridge";

registerRoot(() => <Composition id="Curta" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />);
