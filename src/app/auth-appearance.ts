import type { ComponentProps } from "react";
import { SignIn } from "@clerk/nextjs";

export const authAppearance = {
  variables: {
    colorPrimary: "#52d69a",
    colorPrimaryForeground: "#101b19",
    colorBackground: "#142520",
    colorForeground: "#edf7f2",
    colorMuted: "#183d32",
    colorMutedForeground: "#9eb1a9",
    colorInput: "#101b19",
    colorInputForeground: "#edf7f2",
    colorBorder: "rgba(255, 255, 255, 0.12)",
    colorDanger: "#fca5a5",
    borderRadius: "0.75rem",
  },
} satisfies NonNullable<ComponentProps<typeof SignIn>["appearance"]>;
