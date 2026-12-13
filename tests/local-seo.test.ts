import { describe, expect, it } from "vitest";
import { intlPhone, openingHoursLd, parseAddress, storeJsonLd } from "@/lib/local-seo";

describe("référencement local", () => {
  it("sépare rue, ville et code postal", () => {
    expect(parseAddress("Magasin 11, Amal 1 phase 3, Imm. 9, Tamesna 12150")).toEqual({
      street: "Magasin 11, Amal 1 phase 3, Imm. 9",
      city: "Tamesna",
      postalCode: "12150",
    });
    expect(parseAddress("Quelque part")).toEqual({ street: "Quelque part", city: "", postalCode: "" });
  });

  it("met le téléphone au format international", () => {
    expect(intlPhone("06 72 49 22 86")).toBe("+212 6 72 49 22 86");
    expect(intlPhone("", "212672492286")).toBe("+212 6 72 49 22 86");
    expect(intlPhone("+212 6 72 49 22 86")).toBe("+212 6 72 49 22 86");
  });

  it("décrit le magasin pour Google (adresse, zones servies, liens officiels)", () => {
    const ld = storeJsonLd({
      domain: "skycloud.ma",
      identity: { name: "Sky Cloud" },
      contact: {
        phone: "06 72 49 22 86",
        whatsapp: "212672492286",
        email: "contact@example.ma",
        address: "Magasin 11, Amal 1 phase 3, Imm. 9, Tamesna 12150",
        mapsUrl: "https://maps.app.goo.gl/x",
        mapsQuery: "33.82,-6.91",
        social: { instagram: "https://www.instagram.com/x/" },
      },
      commerce: { cashOnDelivery: true },
      seo: { areaServed: ["Tamesna", "Témara", "Rabat"] },
    });
    expect(ld["@type"]).toBe("ElectronicsStore");
    expect(ld.telephone).toBe("+212 6 72 49 22 86");
    expect(ld.address).toMatchObject({ addressLocality: "Tamesna", postalCode: "12150", addressCountry: "MA" });
    expect(ld.geo).toMatchObject({ latitude: 33.82, longitude: -6.91 });
    expect(ld.areaServed?.map((a) => a.name)).toEqual(["Tamesna", "Témara", "Rabat"]);
    expect(ld.sameAs).toEqual(["https://maps.app.goo.gl/x", "https://www.instagram.com/x/"]);
  });
});

describe("openingHoursLd", () => {
  it("tous les jours 08h00 – 22h00", () => {
    expect(openingHoursLd([{ days: "Tous les jours", time: "08h00 – 22h00" }])).toEqual([
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], opens: "08:00", closes: "22:00" },
    ]);
  });
  it("plages de jours, jour seul, fermé et vide", () => {
    const r = openingHoursLd([
      { days: "Lundi – Samedi", time: "9h – 20h30" },
      { days: "Dimanche", time: "Fermé" },
    ]);
    expect(r).toEqual([
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "09:00", closes: "20:30" },
    ]);
    expect(openingHoursLd([])).toBeUndefined();
    expect(openingHoursLd([{ days: "Sur rendez-vous", time: "10h – 12h" }])).toBeUndefined();
  });
});
