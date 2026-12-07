// Names shown in the Daily Reports. A vehicle is always shown by its NAME, never by its number.
import { S } from "../core/strings.js";

/** @param {string|null|undefined} vehicleId @param {string|null|undefined} name */
export function vehicleLabel(vehicleId, name) {
  if (vehicleId === null || vehicleId === undefined) return S.noVehicle;
  return typeof name === "string" && name.trim() ? name : S.vehicleUnnamed;
}

/** @param {string|null|undefined} name */
export function itemLabel(name) {
  return typeof name === "string" && name.trim() ? name : S.itemUnknown;
}

/** @param {string|null|undefined} name */
export function partyLabel(name) {
  return typeof name === "string" && name.trim() ? name : S.partyUnknown;
}
