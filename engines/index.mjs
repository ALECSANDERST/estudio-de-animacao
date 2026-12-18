// Registro dos motores. Motor novo = pasta em engines/ com motor.mjs exportando { id, nome, estilos, criar, comando, instrucoes, env }.
import { motor as stickman } from "./stickman/motor.mjs";
import { motor as cartoon3d } from "./cartoon3d/motor.mjs";
import { motor as shorts3d } from "./shorts3d/motor.mjs";
export const motores = { cartoon3d, shorts3d, stickman };
export const acharEstilo = (motorId, estiloId) => {
  const m = motores[motorId]; const e = m?.estilos.find((x) => x.id === estiloId);
  if (!e) throw new Error(`Estilo desconhecido: ${motorId}/${estiloId}`);
  return { m, e };
};
