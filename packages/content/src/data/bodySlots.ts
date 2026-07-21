import type { BodySlotDef } from "@tdc/schemas";

export const bodySlots: readonly BodySlotDef[] = [
  { id: "head", name: "Head", equipmentSlot: true },
  { id: "torso", name: "Torso", equipmentSlot: true },
  { id: "leftArm", name: "Left Arm", equipmentSlot: true },
  { id: "rightArm", name: "Right Arm", equipmentSlot: true },
  { id: "leftLeg", name: "Left Leg", equipmentSlot: false },
  { id: "rightLeg", name: "Right Leg", equipmentSlot: false },
];
