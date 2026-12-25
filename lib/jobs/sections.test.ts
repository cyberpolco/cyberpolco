import { describe, expect, it } from "vitest";
import { JOB_SECTIONS, jobTextBlocks, readJobText } from "./sections";

describe("readJobText", () => {
  it("splits an old offer at its titles, in both languages, and keeps the note of a title", () => {
    const en = readJobText({
      description: "WHO WE ARE\r\nAn academy.\r\n\r\nWHAT YOU EARN\r\n70%\r\n\r\nEQUIPMENT REQUIRED (AT YOUR OWN COST)\r\n- Headset\r\n",
    });
    expect(en).toEqual({
      intro: "",
      sections: { whoWeAre: "An academy.", benefits: "70%", requirements: "At your own cost.\n- Headset" },
    });
    const fr = readJobText({
      description:
        "QUI SOMMES-NOUS\nA\nLE POSTE\nB\nCE QUE VOUS GAGNEZ\nC\nPROFIL RECHERCHÉ\nD\nÉQUIPEMENT EXIGÉ (À VOTRE CHARGE)\nE\nLE CONTRAT\nF\nLE PROCESSUS DE SÉLECTION\nG\nCOMMENT POSTULER\nH",
    });
    expect(Object.keys(fr.sections)).toEqual([...JOB_SECTIONS]);
    expect(fr.sections.requirements).toBe("À votre charge.\nE");
  });

  it("loses nothing from an offer without titles", () => {
    expect(readJobText({ description: "Just a text.\nThe role is great." })).toEqual({
      intro: "Just a text.\nThe role is great.",
      sections: {},
    });
  });

  it("uses saved sections as they are", () => {
    const sections = { role: "THE CONTRACT\nstays here" };
    expect(readJobText({ description: "", sections })).toEqual({ intro: "", sections });
  });
});

it("turns lines into text, bullets and steps", () => {
  expect(jobTextBlocks("We offer:\n- One\n- Two\n\n1. CV\n2. Test\nBye")).toEqual([
    { type: "text", text: "We offer:" },
    { type: "bullets", items: ["One", "Two"] },
    { type: "steps", items: ["CV", "Test"] },
    { type: "text", text: "Bye" },
  ]);
});
