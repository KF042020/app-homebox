import fs from "node:fs";
import path from "node:path";

const root = "/usr/src/homebox";

function replaceExactly(file, before, after, description) {
  const fullPath = path.join(root, file);
  const source = fs.readFileSync(fullPath, "utf8");
  const count = source.split(before).length - 1;

  if (count !== 1) {
    throw new Error(
      `Label-maker localization patch expected exactly one occurrence of "${description}" in ${file}, found ${count}`,
    );
  }

  fs.writeFileSync(fullPath, source.replace(before, after), "utf8");
}

// The backend renders label PNGs and has no access to the frontend locale.
// Pass the selected-language text from the UI as query parameters instead.
replaceExactly(
  "backend/app/api/handlers/v1/v1_ctrl_labelmaker.go",
  "func generateOrPrint(ctrl *V1Controller, w http.ResponseWriter, r *http.Request, title string, description string, url string) error {",
  `// labelText returns a caller-supplied translation for fixed text printed on a label.
 // The frontend passes the user's selected language; direct API callers retain English fallbacks.
 func labelText(r *http.Request, param string, fallback string) string {
  if value := strings.TrimSpace(r.URL.Query().Get(param)); value != "" {
   return value
  }
  return fallback
 }

 func labelDynamicLength(r *http.Request, configured bool) bool {
  if configured {
   return true
  }
  return strings.TrimSpace(r.URL.Query().Get("locationLabel")) != "" ||
   strings.TrimSpace(r.URL.Query().Get("locationDescription")) != ""
 }

 func generateOrPrint(ctrl *V1Controller, w http.ResponseWriter, r *http.Request, title string, description string, url string) error {`,
  "labelText helper insertion",
);

replaceExactly(
  "backend/app/api/handlers/v1/v1_ctrl_labelmaker.go",
  "\tparams := labelmaker.NewGenerateParams(int(ctrl.config.LabelMaker.Width), int(ctrl.config.LabelMaker.Height), int(ctrl.config.LabelMaker.Margin), int(ctrl.config.LabelMaker.Padding), ctrl.config.LabelMaker.FontSize, title, description, url, ctrl.config.LabelMaker.DynamicLength, ctrl.config.LabelMaker.AdditionalInformation)",
  [
    "\tdynamicLength := labelDynamicLength(r, ctrl.config.LabelMaker.DynamicLength)",
    "\tparams := labelmaker.NewGenerateParams(int(ctrl.config.LabelMaker.Width), int(ctrl.config.LabelMaker.Height), int(ctrl.config.LabelMaker.Margin), int(ctrl.config.LabelMaker.Padding), ctrl.config.LabelMaker.FontSize, title, description, url, dynamicLength, ctrl.config.LabelMaker.AdditionalInformation)",
  ].join("\n"),
  "dynamic height for translated full-location labels",
);

replaceExactly(
  "backend/app/api/handlers/v1/v1_ctrl_labelmaker.go",
  'return generateOrPrint(ctrl, w, r, location.Name, "Homebox Location", fmt.Sprintf("%s/location/%s", hbURL, location.ID))',
  'description := labelText(r, "locationDescription", "Homebox Location")\n\t\treturn generateOrPrint(ctrl, w, r, location.Name, description, fmt.Sprintf("%s/location/%s", hbURL, location.ID))',
  "location label description",
);

replaceExactly(
  "backend/app/api/handlers/v1/v1_ctrl_labelmaker.go",
  'description += fmt.Sprintf("\\nLocation: %s", item.Parent.Name)',
  [
    "\t\tlocations, err := ctrl.niimbotLocationPath(auth, item.Parent)",
    "\t\tif err != nil { return err }",
    '\t\tif locationPath := formatNiimbotLocationPath(locations); locationPath != "" {',
    '\t\t\tdescription += fmt.Sprintf("\\n%s: %s", labelText(r, "locationLabel", "Location"), locationPath)',
    "\t\t}",
  ].join("\n"),
  "item location prefix",
);

replaceExactly(
  "backend/app/api/handlers/v1/v1_ctrl_labelmaker.go",
  'description += fmt.Sprintf("\\nLocation: %s", item.Items[0].Parent.Name)',
  [
    "\t\tlocations, err := ctrl.niimbotLocationPath(auth, item.Items[0].Parent)",
    "\t\tif err != nil { return err }",
    '\t\tif locationPath := formatNiimbotLocationPath(locations); locationPath != "" {',
    '\t\t\tdescription += fmt.Sprintf("\\n%s: %s", labelText(r, "locationLabel", "Location"), locationPath)',
    "\t\t}",
  ].join("\n"),
  "asset location prefix",
);

// Pass translations from the currently selected UI language.
replaceExactly(
  "frontend/components/global/LabelMaker.vue",
  `    if (props.type === "item" || props.type === "entity") {
      return route(` +
    "`/labelmaker/entity/${props.id}`, params);" +
    `
    } else if (props.type === "location") {
      return route(` +
    "`/labelmaker/location/${props.id}`, params);" +
    `
    } else if (props.type === "asset") {
      return route(` +
    "`/labelmaker/asset/${props.id}`, params);" +
    `
    } else {`,
  `    // The backend has no translations of its own, so pass the user's selected language.
    if (props.type === "item" || props.type === "entity") {
      params.locationLabel = t("components.global.label_maker.location_label");
      return route(` +
    "`/labelmaker/entity/${props.id}`, params);" +
    `
    } else if (props.type === "location") {
      params.locationDescription = t("components.global.label_maker.location_description");
      return route(` +
    "`/labelmaker/location/${props.id}`, params);" +
    `
    } else if (props.type === "asset") {
      params.locationLabel = t("components.global.label_maker.location_label");
      return route(` +
    "`/labelmaker/asset/${props.id}`, params);" +
    `
    } else {`,
  "frontend label URL generation",
);

// Keep label-specific wording separate from the general UI term "Lokalizacja".
for (const [file, values] of [
  [
    "frontend/locales/en.json",
    {
      location_label: "Location",
      location_description: "Homebox Location",
      server_print: "Print on Crafts&Co",
      toast: { print_success: "Label sent to Crafts&Co" },
    },
  ],
  [
    "frontend/locales/pl.json",
    {
      location_label: "Miejsce",
      location_description: "Miejsce",
      server_print: "Drukuj na Crafts&Co",
      toast: { print_success: "Etykieta przekazana do Crafts&Co" },
    },
  ],
]) {
  const fullPath = path.join(root, file);
  const locale = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  locale.components ??= {};
  locale.components.global ??= {};
  locale.components.global.label_maker ??= {};
  const { toast, ...labelMakerValues } = values;
  Object.assign(locale.components.global.label_maker, labelMakerValues);
  if (toast) {
    Object.assign(locale.components.global.label_maker.toast, toast);
  }
  fs.writeFileSync(fullPath, JSON.stringify(locale, null, 4) + "\n", "utf8");
}

// Regression tests for translated text and English fallback behavior.
const testPath = path.join(
  root,
  "backend/app/api/handlers/v1/v1_ctrl_labelmaker_test.go",
);
fs.writeFileSync(
  testPath,
  `package v1

import (
 "net/http/httptest"
 "testing"

 "github.com/stretchr/testify/assert"
)

func TestLabelText(t *testing.T) {
 cases := []struct {
  name string
  target string
  param string
  fallback string
  expected string
 }{
  {
   name: "missing parameter falls back to English",
   target: "/labelmaker/item/1",
   param: "locationLabel",
   fallback: "Location",
   expected: "Location",
  },
  {
   name: "translation is used when supplied",
   target: "/labelmaker/item/1?locationLabel=Miejsce",
   param: "locationLabel",
   fallback: "Location",
   expected: "Miejsce",
  },
  {
   name: "empty value falls back to English",
   target: "/labelmaker/item/1?locationLabel=",
   param: "locationLabel",
   fallback: "Location",
   expected: "Location",
  },
  {
   name: "surrounding whitespace is trimmed",
   target: "/labelmaker/item/1?locationLabel=%20Miejsce%20",
   param: "locationLabel",
   fallback: "Location",
   expected: "Miejsce",
  },
  {
   name: "location descriptor is independently translated",
   target: "/labelmaker/location/1?locationDescription=Miejsce",
   param: "locationDescription",
   fallback: "Homebox Location",
   expected: "Miejsce",
  },
 }

 for _, tc := range cases {
  t.Run(tc.name, func(t *testing.T) {
   request := httptest.NewRequest("GET", tc.target, nil)
   assert.Equal(t, tc.expected, labelText(request, tc.param, tc.fallback))
  })
 }
}

func TestLabelDynamicLengthForFullLocation(t *testing.T) {
 cases := []struct {
  name string
  target string
  configured bool
  want bool
 }{
  {name: "fixed labels retain configured height", target: "/labelmaker/item/1", configured: false, want: false},
  {name: "configured dynamic height is preserved", target: "/labelmaker/item/1", configured: true, want: true},
  {name: "translated item location expands the PNG", target: "/labelmaker/item/1?locationLabel=Miejsce", want: true},
  {name: "translated asset location expands the PNG", target: "/labelmaker/asset/1?locationLabel=Miejsce", want: true},
  {name: "location labels expand the PNG", target: "/labelmaker/location/1?locationDescription=Miejsce", want: true},
 }
 for _, tc := range cases {
  t.Run(tc.name, func(t *testing.T) {
   request := httptest.NewRequest("GET", tc.target, nil)
   assert.Equal(t, tc.want, labelDynamicLength(request, tc.configured))
  })
 }
}
`,
  "utf8",
);
