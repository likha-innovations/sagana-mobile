const { i18n, resolveLanguage, displayValue } = require("./i18n-harness");
const {
  localizedNotification,
  automationMessage,
} = require("./alerts-harness");
const en = i18n.getResourceBundle("en", "translation");
const tl = i18n.getResourceBundle("tl", "translation");
const translate = i18n.getFixedT("tl");

test("alert translation requires intact event data and preserves original records", () => {
  const alert = Object.freeze({
    type: "sensor",
    title: "High Temperature Alert",
    message: "Unit 1 recorded core temperature of 62.1°C exceeding threshold.",
    metadata: { temperature: 62.1 },
  });
  expect(localizedNotification(alert, "tl").message).toContain("62.1°C");
  expect(localizedNotification(alert, "tl").title).toBe(
    "Babala sa mataas na temperatura",
  );
  expect(localizedNotification(alert, "en")).toBe(alert);
  for (const item of [
    { ...alert, metadata: {} },
    { ...alert, metadata: { temperature: 61 } },
    { ...alert, message: "Firmware warning" },
  ]) {
    expect(localizedNotification(item, "tl")).toBe(item);
  }
  expect(
    automationMessage("top_lid_closed", "Feedstock top lid closed", "tl"),
  ).toContain("Isinara");
  expect(automationMessage("unknown", "Feedstock top lid closed", "tl")).toBe(
    "Feedstock top lid closed",
  );
});

test("dictionaries have identical keys and interpolation parameters", () => {
  const params = (text) => (text.match(/{{\w+}}/g) || []).sort();
  expect(Object.keys(tl)).toEqual(Object.keys(en));
  for (const group of Object.keys(en)) {
    expect(Object.keys(tl[group])).toEqual(Object.keys(en[group]));
    for (const [key, text] of Object.entries(en[group])) {
      expect(tl[group][key].trim()).not.toBe("");
      expect(params(tl[group][key])).toEqual(params(text));
    }
  }
});

test("displaying validation errors preserves raw codes and numeric precision", () => {
  const message = "Minimum total feedstock weight is 2.50 kg";
  expect(displayValue(message, translate, "tl")).toContain("2.50 kg");
  expect(displayValue(message, i18n.getFixedT("en"), "en")).toBe(message);
  expect(
    displayValue("Maximum capacity reached (50 kg max)", translate, "tl"),
  ).toContain("50 kg");
  expect(
    displayValue(
      "Verification failed with status: needs_second_factor",
      translate,
      "tl",
    ),
  ).toContain("needs_second_factor");
});

test("language is scoped to the active session and falls back to English", () => {
  expect(resolveLanguage(true, "tl", "en")).toBe("tl");
  expect(resolveLanguage(true, undefined, "tl")).toBe("en");
  expect(resolveLanguage(true, "unknown", "tl")).toBe("en");
  expect(resolveLanguage(false, "tl", "en")).toBe("en");
  expect(resolveLanguage(false, undefined, "tl")).toBe("tl");
  expect(i18n.t("common.save", { lng: "fr" })).toBe("Save");
  expect(translate("dashboard.greeting", { name: "Ana & Jo" })).toBe(
    "Kumusta, Ana & Jo!",
  );
  expect(i18n.t("common.duration", { count: 1 })).toBe("1 day");
  expect(i18n.t("common.duration", { count: 2 })).toBe("2 days");
  expect(translate("common.duration", { count: 0 })).toBe("0 araw");
  expect(displayValue("Last 7 days", translate)).toBe("Huling 7 araw");
  expect(displayValue("Unexpected error 42", translate)).toBe(
    "Unexpected error 42",
  );
});
