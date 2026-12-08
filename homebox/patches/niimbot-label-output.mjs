import fs from "node:fs";
import path from "node:path";
const root = "/usr/src/homebox";
function replaceExactly(file, before, after, description) {
  const fullPath = path.join(root, file);
  const source = fs.readFileSync(fullPath, "utf8");
  const count = source.split(before).length - 1;
  if (count !== 1)
    throw new Error(
      "Niimbot patch expected one occurrence of " +
        description +
        " in " +
        file +
        ", found " +
        count,
    );
  fs.writeFileSync(fullPath, source.replace(before, after), "utf8");
}

replaceExactly(
  "backend/app/api/handlers/v1/controller.go",
  '\t"net/http"\n\t"time"',
  '\t"net/http"\n\t"os"\n\t"time"',
  "status os import",
);
replaceExactly(
  "backend/app/api/handlers/v1/controller.go",
  '\t\tLabelPrinting     bool            `json:"labelPrinting"`\n\t\tOIDC',
  '\t\tLabelPrinting     bool            `json:"labelPrinting"`\n\t\tNiimbotPrinting   bool            `json:"niimbotPrinting"`\n\t\tOIDC',
  "status field",
);
replaceExactly(
  "backend/app/api/handlers/v1/controller.go",
  "\t\t\tLabelPrinting:     ctrl.config.LabelMaker.PrintCommand != nil,\n\t\t\tOIDC: OIDCStatus{",
  '\t\t\tLabelPrinting:     ctrl.config.LabelMaker.PrintCommand != nil,\n\t\t\tNiimbotPrinting:   os.Getenv("HBOX_LABEL_MAKER_NIIMBOT_ENABLED") == "true",\n\t\t\tOIDC: OIDCStatus{',
  "status value",
);

replaceExactly(
  "backend/app/api/handlers/v1/v1_ctrl_labelmaker.go",
  "func generateOrPrint(ctrl *V1Controller, w http.ResponseWriter, r *http.Request, title string, description string, url string) error {",
  [
    "func buildLabelURL(r *http.Request, baseURL, routePath string, useIngress bool) string {",
    '\tingressPath := ""\n\tif useIngress {\n\t\tingressPath = strings.TrimRight(strings.TrimSpace(r.Header.Get("X-Homebox-Ingress-Path")), "/")\n\t}',
    '\tbaseURL = strings.TrimRight(baseURL, "/")',
    '\tif ingressPath != "" && !strings.HasSuffix(baseURL, ingressPath) {',
    "\t\tbaseURL += ingressPath",
    "\t}",
    '\treturn baseURL + "/" + strings.TrimLeft(routePath, "/")',
    "}",
    "",
    "func generateOrPrint(ctrl *V1Controller, w http.ResponseWriter, r *http.Request, title string, description string, url string) error {",
  ].join("\n"),
  "Ingress-aware label URL helper",
);

replaceExactly(
  "backend/app/api/handlers/v1/v1_ctrl_labelmaker.go",
  '\t\treturn generateOrPrint(ctrl, w, r, location.Name, description, fmt.Sprintf("%s/location/%s", hbURL, location.ID))',
  [
    '\t\tlabelURL := buildLabelURL(r, hbURL, fmt.Sprintf("/location/%s", location.ID), ctrl.config.Options.Hostname == "")',
    "\t\treturn generateOrPrint(ctrl, w, r, location.Name, description, labelURL)",
  ].join("\n"),
  "location label URL",
);

const itemBefore = [
  "\t\thbURL := GetHBURL(r, &ctrl.config.Options, ctrl.url)",
  '\t\treturn generateOrPrint(ctrl, w, r, item.Name, description, fmt.Sprintf("%s/item/%s", hbURL, item.ID))',
].join("\n");
const itemAfter = [
  "\t\thbURL := GetHBURL(r, &ctrl.config.Options, ctrl.url)",
  '\t\tlabelURL := buildLabelURL(r, hbURL, fmt.Sprintf("/item/%s", item.ID), ctrl.config.Options.Hostname == "")',
  "\t\tif niimbotPrintRequested(r) {",
  "\t\t\treturn ctrl.queueNiimbotLabel(w, auth, item, labelURL)",
  "\t\t}",
  "\t\treturn generateOrPrint(ctrl, w, r, item.Name, description, labelURL)",
].join("\n");
replaceExactly(
  "backend/app/api/handlers/v1/v1_ctrl_labelmaker.go",
  itemBefore,
  itemAfter,
  "item label route",
);

const assetBefore = [
  "\t\thbURL := GetHBURL(r, &ctrl.config.Options, ctrl.url)",
  '\t\treturn generateOrPrint(ctrl, w, r, item.Items[0].AssetID.String(), description, fmt.Sprintf("%s/a/%s", hbURL, item.Items[0].AssetID.String()))',
].join("\n");
const assetAfter = [
  "\t\thbURL := GetHBURL(r, &ctrl.config.Options, ctrl.url)",
  '\t\tlabelURL := buildLabelURL(r, hbURL, fmt.Sprintf("/a/%s", item.Items[0].AssetID.String()), ctrl.config.Options.Hostname == "")',
  "\t\tif niimbotPrintRequested(r) {",
  "\t\t\tniimbotItem, err := ctrl.repo.Entities.GetOneByGroup(auth, auth.GID, item.Items[0].ID)",
  "\t\t\tif err != nil { return err }",
  "\t\t\treturn ctrl.queueNiimbotLabel(w, auth, niimbotItem, labelURL)",
  "\t\t}",
  "\t\treturn generateOrPrint(ctrl, w, r, item.Items[0].AssetID.String(), description, labelURL)",
].join("\n");
replaceExactly(
  "backend/app/api/handlers/v1/v1_ctrl_labelmaker.go",
  assetBefore,
  assetAfter,
  "asset label route",
);

replaceExactly(
  "frontend/lib/api/types/data-contracts.ts",
  "  labelPrinting: boolean;\n  latest: Latest;",
  "  labelPrinting: boolean;\n  niimbotPrinting: boolean;\n  latest: Latest;",
  "frontend status type",
);
replaceExactly(
  "frontend/composables/use-auth-context.ts",
  [
    '  private static readonly cookieTokenKey = "hb.auth.session";',
    '  private static readonly cookieAttachmentTokenKey = "hb.auth.attachment_token";',
  ].join("\n"),
  [
    '  private static readonly cookieTokenKey = "hb.auth.session.homebox-niimbot-test";',
    '  private static readonly cookieAttachmentTokenKey = "hb.auth.attachment_token.homebox-niimbot-test";',
  ].join("\n"),
  "beta-specific authentication cookies",
);

replaceExactly(
  "backend/app/api/handlers/v1/v1_ctrl_auth.go",
  [
    '	cookieNameToken    = "hb.auth.token"',
    '	cookieNameRemember = "hb.auth.remember"',
    '	cookieNameSession  = "hb.auth.session"',
  ].join("\n"),
  [
    '	cookieNameToken            = "hb.auth.token.homebox-niimbot-test"',
    '	cookieNameRemember         = "hb.auth.remember.homebox-niimbot-test"',
    '	cookieNameSession          = "hb.auth.session.homebox-niimbot-test"',
    '	cookieNameAttachmentToken  = "hb.auth.attachment_token.homebox-niimbot-test"',
  ].join("\n"),
  "beta-specific backend authentication cookies",
);

replaceExactly(
  "backend/app/api/handlers/v1/v1_ctrl_auth.go",
  '			Name:     "hb.auth.attachment_token",\n			Value:    attachmentToken,',
  '			Name:     cookieNameAttachmentToken,\n			Value:    attachmentToken,',
  "attachment token cookie creation",
);

replaceExactly(
  "backend/app/api/handlers/v1/v1_ctrl_auth.go",
  '		Name:     "hb.auth.attachment_token",\n		Value:    "",',
  '		Name:     cookieNameAttachmentToken,\n		Value:    "",',
  "attachment token cookie deletion",
);

const labelMakerPath = "frontend/components/global/LabelMaker.vue";
replaceExactly(
  labelMakerPath,
  "  const serverPrinting = ref(false);",
  "  const serverPrinting = ref(false);\n  const niimbotPrinting = ref(false);",
  "loading state",
);
replaceExactly(
  labelMakerPath,
  "  function downloadLabel() {",
  [
    "  async function niimbotPrint() {",
    "    niimbotPrinting.value = true;",
    "    try {",
    "      const response = await fetch(getLabelUrl(false, true));",
    '      if (!response.ok) throw new Error("Niimbot queue request failed: " + response.status);',
    "    } catch (err) {",
    '      console.error("Failed to queue Niimbot label:", err);',
    "      niimbotPrinting.value = false;",
    '      toast.error(t("components.global.label_maker.toast.niimbot_print_failed"));',
    "      return;",
    "    }",
    '    toast.success(t("components.global.label_maker.toast.niimbot_print_success"));',
    "    closeDialog(DialogID.PrintLabel);",
    "    niimbotPrinting.value = false;",
    "  }",
    "",
    "  function downloadLabel() {",
  ].join("\n"),
  "print handler",
);
replaceExactly(
  labelMakerPath,
  "  function getLabelUrl(print: boolean): string {",
  "  function getLabelUrl(print: boolean, niimbot = false): string {",
  "URL signature",
);
replaceExactly(
  labelMakerPath,
  "    const params: Record<string, QueryValue> = { print };",
  "    const params: Record<string, QueryValue> = { print };\n\n    if (niimbot) {\n      params.niimbot = true;\n    }",
  "URL parameter",
);
replaceExactly(
  labelMakerPath,
  '        <Button type="submit" @click="browserPrint">',
  [
    '        <Button v-if="status?.niimbotPrinting && props.type !== \'location\'" type="submit" :disabled="niimbotPrinting" @click="niimbotPrint">',
    '          <MdiLoading v-if="niimbotPrinting" class="animate-spin" />',
    '          {{ $t("components.global.label_maker.niimbot_print") }}',
    "        </Button>",
    '        <Button type="submit" @click="browserPrint">',
  ].join("\n"),
  "Niimbot button",
);

for (const [file, strings] of [
  [
    "frontend/locales/en.json",
    {
      niimbot_print: "Print on Niimbot",
      toast: {
        niimbot_print_failed: "Failed to queue the Niimbot label",
        niimbot_print_success: "Niimbot label queued for printing",
      },
    },
  ],
  [
    "frontend/locales/pl.json",
    {
      niimbot_print: "Drukuj na Niimbot",
      toast: {
        niimbot_print_failed: "Nie udało się przekazać etykiety do Niimbot",
        niimbot_print_success: "Etykieta przekazana do kolejki Niimbot",
      },
    },
  ],
]) {
  const fullPath = path.join(root, file);
  const locale = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  const maker = locale.components.global.label_maker;
  maker.niimbot_print = strings.niimbot_print;
  Object.assign(maker.toast, strings.toast);
  fs.writeFileSync(fullPath, JSON.stringify(locale, null, 4) + "\n", "utf8");
}

const goFile =
  [
    "package v1",
    "",
    "import (",
    '\t"encoding/json"',
    '\t"fmt"',
    '\t"net/http"',
    '\t"os"',
    '\t"path/filepath"',
    '\t"strconv"',
    '\t"strings"',
    "",
    '\t"github.com/google/uuid"',
    '\t"github.com/sysadminsmedia/homebox/backend/internal/core/services"',
    '\t"github.com/sysadminsmedia/homebox/backend/internal/data/repo"',
    '\t"github.com/sysadminsmedia/homebox/backend/internal/sys/validate"',
    ")",
    "",
    "const (",
    '\tniimbotPrintDirectory = \"/data/homebox/labels/niimbot\"',
    "\tniimbotCanvasWidth = 384",
    "\tniimbotCanvasHeight = 240",
    "\tniimbotQRSize = 192",
    "\tniimbotQRBaseY = 36",
    "\tniimbotTitleX = 8",
    "\tniimbotTitleY = 4",
    "\tniimbotTitleWidth = niimbotCanvasWidth - 16",
    "\tniimbotTitleHeight = 32",
    "\tniimbotTextStartY = 48",
    "\tniimbotTextRowHeight = 38",
    "\tniimbotTextRightMargin = 8",
    ")",
    "type niimbotLocationFields struct {",
    "\tWarehouse string",
    "\tRack string",
    "\tShelf string",
    "}",
    "",
    "type niimbotPayloadElement struct {",
    '\tType string `json:"type"`',
    '\tX int `json:"x"`',
    '\tY int `json:"y"`',
    '\tData string `json:"data,omitempty"`',
    '\tValue string `json:"value,omitempty"`',
    '\tWidth int `json:"width,omitempty"`',
    '\tHeight int `json:"height,omitempty"`',
    '\tSize int `json:"size,omitempty"`',
    '\tEclevel string `json:"eclevel,omitempty"`',
    '\tFit string `json:"fit,omitempty"`',
    '\tMinSize int `json:"min_size,omitempty"`',
    '\tMaxLines int `json:"max_lines,omitempty"`',
    '\tAlign string `json:"align,omitempty"`',
    '\tVAlign string `json:"valign,omitempty"`',
    '\tPadding int `json:"padding,omitempty"`',
    '\tColor string `json:"color,omitempty"`',
    "}",
    "",
    "type niimbotPrintMessage struct {",
    '\tWidth int `json:"width"`',
    '\tHeight int `json:"height"`',
    '\tRotate int `json:"rotate"`',
    '\tPayload []niimbotPayloadElement `json:"payload"`',
    "}",
    "",
    "type niimbotLayoutOptions struct {",
    "\tQRLeft int",
    "\tQRTop int",
    "\tTextGap int",
    "\tTextVerticalGap int",
    "}",
    "",
    "func niimbotLayoutOptionsFromEnv() niimbotLayoutOptions {",
    '\treturn niimbotLayoutOptions{QRLeft: niimbotEnvInt("HBOX_LABEL_MAKER_NIIMBOT_QR_LEFT", 8, 0, 80), QRTop: niimbotEnvInt("HBOX_LABEL_MAKER_NIIMBOT_QR_TOP", 12, 0, 12), TextGap: niimbotEnvInt("HBOX_LABEL_MAKER_NIIMBOT_TEXT_GAP", 8, 0, 40), TextVerticalGap: niimbotEnvInt("HBOX_LABEL_MAKER_NIIMBOT_TEXT_VERTICAL_GAP", 6, 0, 9)}',
    "}",
    "",
    "func niimbotEnvInt(name string, fallback, min, max int) int {",
    "\tvalue, err := strconv.Atoi(os.Getenv(name))",
    "\tif err != nil || value < min || value > max { return fallback }",
    "\treturn value",
    "}",
    "",
    "func niimbotPrintRequested(r *http.Request) bool {",
    '\treturn queryBool(r.URL.Query().Get("niimbot"))',
    "}",
    "",
    "func splitNiimbotLocation(path []string) niimbotLocationFields {",
    "\tvar fields niimbotLocationFields",
    "\tif len(path) == 0 { return fields }",
    "\tfields.Warehouse = path[0]",
    '\tif len(path) == 2 { fields.Rack = path[1] } else if len(path) >= 3 { fields.Shelf = path[len(path)-1]; fields.Rack = strings.Join(path[1:len(path)-1], " / ") }',
    "\treturn fields",
    "}",
    "",
    "func cleanNiimbotLine(value string) string {",
    '\treturn strings.Join(strings.Fields(value), " ")',
    "}",
    "",
    "func buildNiimbotPrintMessage(item repo.EntityOut, labelURL string, locations []string, layout niimbotLayoutOptions) ([]byte, error) {",
    '\tif layout.QRLeft < 0 || layout.QRLeft > 80 || layout.QRTop < 0 || layout.QRTop > 12 || layout.TextGap < 0 || layout.TextGap > 40 || layout.TextVerticalGap < 0 || layout.TextVerticalGap > 9 { return nil, fmt.Errorf("Niimbot layout settings are outside the allowed ranges") }',
    "\ttextX := layout.QRLeft + niimbotQRSize + layout.TextGap",
    "\ttextWidth := niimbotCanvasWidth - textX - niimbotTextRightMargin",
    "\tqrY := niimbotQRBaseY + layout.QRTop",
    "\tlastTextY := niimbotTextStartY + 3*(niimbotTextRowHeight+layout.TextVerticalGap)",
    '\tif textWidth < 1 || qrY+niimbotQRSize > niimbotCanvasHeight || lastTextY+niimbotTextRowHeight > niimbotCanvasHeight { return nil, fmt.Errorf("Niimbot layout does not fit the label canvas") }',
    "\tlocation := splitNiimbotLocation(locations)",
    "\ttextLines := []string{cleanNiimbotLine(item.AssetID.String()), cleanNiimbotLine(location.Warehouse), cleanNiimbotLine(location.Rack), cleanNiimbotLine(location.Shelf)}",
    "\tpayload := []niimbotPayloadElement{",
    '\t\t{Type: "text_fit", X: niimbotTitleX, Y: niimbotTitleY, Value: cleanNiimbotLine(item.Name), Width: niimbotTitleWidth, Height: niimbotTitleHeight, Size: 22, MinSize: 12, MaxLines: 2, Fit: "shrink_ellipsis", Align: "left", VAlign: "middle", Color: "black"},',
    '\t\t{Type: "qrcode", X: layout.QRLeft, Y: qrY, Data: labelURL, Width: niimbotQRSize, Height: niimbotQRSize, Eclevel: "h"},',
    "\t}",
    "\tfor i, line := range textLines {",
    '\t\tpayload = append(payload, niimbotPayloadElement{Type: "text_fit", X: textX, Y: niimbotTextStartY + i*(niimbotTextRowHeight+layout.TextVerticalGap), Value: line, Width: textWidth, Height: niimbotTextRowHeight, Size: 22, MinSize: 10, MaxLines: 1, Fit: "shrink_ellipsis", Align: "left", VAlign: "middle", Color: "black"})',
    "\t}",
    "\tmessage := niimbotPrintMessage{Width: niimbotCanvasWidth, Height: niimbotCanvasHeight, Rotate: 0, Payload: payload}",
    "\treturn json.Marshal(message)",
    "}",
    "",
    "func (ctrl *V1Controller) niimbotLocationPath(auth services.Context, parent *repo.EntitySummary) ([]string, error) {",
    "\tif parent == nil { return nil, nil }",
    "\tcurrentID := parent.ID",
    "\tseen := make(map[uuid.UUID]struct{})",
    "\tvar reversed []string",
    "\tfor depth := 0; currentID != uuid.Nil; depth++ {",
    '\t\tif depth >= 32 { return nil, fmt.Errorf("location hierarchy exceeds 32 levels") }',
    '\t\tif _, exists := seen[currentID]; exists { return nil, fmt.Errorf("cycle detected in location hierarchy at %s", currentID) }',
    "\t\tseen[currentID] = struct{}{}",
    "\t\tlocation, err := ctrl.repo.Entities.GetContainerByGroup(auth, auth.GID, currentID)",
    '\t\tif err != nil { return nil, fmt.Errorf("failed to load parent location: %w", err) }',
    "\t\treversed = append(reversed, location.Name)",
    "\t\tif location.Parent == nil { break }",
    "\t\tcurrentID = location.Parent.ID",
    "\t}",
    "\tfor left, right := 0, len(reversed)-1; left < right; left, right = left+1, right-1 { reversed[left], reversed[right] = reversed[right], reversed[left] }",
    "\treturn reversed, nil",
    "}",
    "",
    "func (ctrl *V1Controller) queueNiimbotLabel(w http.ResponseWriter, auth services.Context, item repo.EntityOut, labelURL string) error {",
    '\tif os.Getenv("HBOX_LABEL_MAKER_NIIMBOT_ENABLED") != "true" { return validate.NewRequestError(fmt.Errorf("Niimbot MQTT output is disabled or not configured"), http.StatusServiceUnavailable) }',
    "\tlocations, err := ctrl.niimbotLocationPath(auth, item.Parent)",
    "\tif err != nil { return err }",
    "\tmessage, err := buildNiimbotPrintMessage(item, labelURL, locations, niimbotLayoutOptionsFromEnv())",
    "\tif err != nil { return err }",
    '\tif err := os.MkdirAll(niimbotPrintDirectory, 0750); err != nil { return fmt.Errorf("failed to create Niimbot queue directory: %w", err) }',
    '\tfile, err := os.CreateTemp(filepath.Clean(niimbotPrintDirectory), "niimbot-*.json")',
    '\tif err != nil { return fmt.Errorf("failed to create Niimbot print job: %w", err) }',
    "\tfileName := file.Name()",
    '\tif _, err := file.Write(message); err != nil { _ = file.Close(); _ = os.Remove(fileName); return fmt.Errorf("failed to write Niimbot print job: %w", err) }',
    '\tif err := file.Close(); err != nil { _ = os.Remove(fileName); return fmt.Errorf("failed to close Niimbot print job: %w", err) }',
    '\tw.Header().Set("Content-Type", "text/plain; charset=utf-8")',
    "\tw.WriteHeader(http.StatusAccepted)",
    '\t_, err = w.Write([]byte("Niimbot print job queued"))',
    "\treturn err",
    "}",
    "",
  ].join("\n") + "\n";
fs.writeFileSync(
  path.join(root, "backend/app/api/handlers/v1/niimbot_label_output.go"),
  goFile,
  "utf8",
);

const testFile =
  [
    "package v1",
    "",
    "import (",
    '\t"encoding/json"',
    '\t"net/http/httptest"',
    '\t"testing"',
    "",
    '\t"github.com/sysadminsmedia/homebox/backend/internal/data/repo"',
    ")",
    "",
    "func TestNiimbotAuthCookieNamesAreIsolated(t *testing.T) {",
    '\twant := []string{"hb.auth.token.homebox-niimbot-test", "hb.auth.remember.homebox-niimbot-test", "hb.auth.session.homebox-niimbot-test", "hb.auth.attachment_token.homebox-niimbot-test"}',
    '\tgot := []string{cookieNameToken, cookieNameRemember, cookieNameSession, cookieNameAttachmentToken}',
    '\tif len(got) != len(want) { t.Fatalf("got %d cookie names, want %d", len(got), len(want)) }',
    '\tfor i := range want { if got[i] != want[i] { t.Errorf("cookie %d = %q, want %q", i, got[i], want[i]) } }',
    "}",
    "",
    "func TestSplitNiimbotLocation(t *testing.T) {",
    '\tgot := splitNiimbotLocation([]string{"Magazyn", "Regał", "Półka"})',
    '\twant := niimbotLocationFields{Warehouse: "Magazyn", Rack: "Regał", Shelf: "Półka"}',
    '\tif got != want { t.Fatalf("got %#v, want %#v", got, want) }',
    "}",
    "",
    "func TestBuildNiimbotPrintMessage(t *testing.T) {",
    '\titem := repo.EntityOut{AssetID: repo.AssetID(123456), EntitySummary: repo.EntitySummary{Name: "Sterownik"}}',
    "\tlayout := niimbotLayoutOptions{QRLeft: 8, QRTop: 12, TextGap: 8, TextVerticalGap: 6}",
    '\traw, err := buildNiimbotPrintMessage(item, "https://homebox.example/item/abc", []string{"Magazyn", "Regał", "Półka"}, layout)',
    "\tif err != nil { t.Fatal(err) }",
    "\tvar message niimbotPrintMessage",
    "\tif err := json.Unmarshal(raw, &message); err != nil { t.Fatal(err) }",
    '\tif message.Width != 384 || message.Height != 240 || len(message.Payload) != 6 { t.Fatalf("unexpected canvas/payload: %#v", message) }',
    "\ttitle := message.Payload[0]",
    '\tif title.Type != "text_fit" || title.Value != "Sterownik" || title.X != 8 || title.Y != 4 || title.Width != 368 || title.Height != 32 || title.MaxLines != 2 { t.Fatalf("unexpected full-width title: %#v", title) }',
    "\tqr := message.Payload[1]",
    '\tif qr.Type != "qrcode" || qr.Data != "https://homebox.example/item/abc" || qr.X != 8 || qr.Y != 48 || qr.Width != 192 || qr.Height != 192 { t.Fatalf("unexpected QR: %#v", qr) }',
    '\twant := []string{"123-456", "Magazyn", "Regał", "Półka"}',
    "\tfor i, expected := range want {",
    "\t\telement := message.Payload[i+2]",
    '\t\tif element.Type != "text_fit" || element.Value != expected || element.MaxLines != 1 || element.Fit != "shrink_ellipsis" || element.X != 208 || element.Width != 168 || element.Y != 48+i*44 { t.Fatalf("unexpected text row %d: %#v", i, element) }',
    "\t}",
    "}",
    "",
    "func TestBuildNiimbotPrintMessageWithCustomLayout(t *testing.T) {",
    '\titem := repo.EntityOut{AssetID: repo.AssetID(123456), EntitySummary: repo.EntitySummary{Name: "Sterownik"}}',
    "\tlayout := niimbotLayoutOptions{QRLeft: 4, QRTop: 5, TextGap: 2, TextVerticalGap: 3}",
    '\traw, err := buildNiimbotPrintMessage(item, "https://homebox.example/item/abc", nil, layout)',
    "\tif err != nil { t.Fatal(err) }",
    "\tvar message niimbotPrintMessage",
    "\tif err := json.Unmarshal(raw, &message); err != nil { t.Fatal(err) }",
    '\tif message.Payload[0].X != 8 || message.Payload[0].Y != 4 || message.Payload[0].Width != 368 { t.Fatalf("title should retain full-width layout: %#v", message.Payload[0]) }',
    "\tqr := message.Payload[1]",
    '\tif qr.X != 4 || qr.Y != 41 || qr.Width != 192 { t.Fatalf("custom QR offsets not applied: %#v", qr) }',
    "\tfirstText := message.Payload[2]",
    '\tif firstText.X != 198 || firstText.Width != 178 || firstText.Y != 48 { t.Fatalf("custom horizontal layout not applied: %#v", firstText) }',
    "\tfor i, expectedY := range []int{48, 89, 130, 171} {",
    '\t\tif got := message.Payload[i+2].Y; got != expectedY { t.Fatalf("row %d Y = %d, want %d", i, got, expectedY) }',
    "\t}",
    "}",
    "",
    "func TestBuildNiimbotPrintMessageRejectsOutOfRangeQRTop(t *testing.T) {",
    '\titem := repo.EntityOut{AssetID: repo.AssetID(123456), EntitySummary: repo.EntitySummary{Name: "Sterownik"}}',
    "\tlayout := niimbotLayoutOptions{QRLeft: 8, QRTop: 13, TextGap: 8, TextVerticalGap: 6}",
    '\tif _, err := buildNiimbotPrintMessage(item, "https://homebox.example/item/abc", nil, layout); err == nil { t.Fatal("expected out-of-range QR top offset to be rejected") }',
    "}",
    "",
    "func TestBuildLabelURLIncludesIngressPath(t *testing.T) {",
    '\trequest := httptest.NewRequest("GET", "https://ha.example/api/hassio_ingress/abc/api/v1/labelmaker/item/1", nil)',
    '\trequest.Header.Set("X-Homebox-Ingress-Path", "/api/hassio_ingress/abc")',
    '\tgot := buildLabelURL(request, "https://ha.example", "/item/123", true)',
    '\twant := "https://ha.example/api/hassio_ingress/abc/item/123"',
    '\tif got != want { t.Fatalf("got %q, want %q", got, want) }',
    "}",
    "",
    "func TestBuildLabelURLDoesNotDuplicateConfiguredIngressPath(t *testing.T) {",
    '\trequest := httptest.NewRequest("GET", "https://ha.example/api/hassio_ingress/abc/api/v1/labelmaker/item/1", nil)',
    '\trequest.Header.Set("X-Homebox-Ingress-Path", "/api/hassio_ingress/abc/")',
    '\tgot := buildLabelURL(request, "https://ha.example/api/hassio_ingress/abc/", "/item/123", true)',
    '\twant := "https://ha.example/api/hassio_ingress/abc/item/123"',
    '\tif got != want { t.Fatalf("got %q, want %q", got, want) }',
    "}",
    "",
    "func TestBuildLabelURLForDirectAccess(t *testing.T) {",
    '\trequest := httptest.NewRequest("GET", "https://homebox.example/api/v1/labelmaker/item/1", nil)',
    '\tgot := buildLabelURL(request, "https://homebox.example", "/item/123", true)',
    '\twant := "https://homebox.example/item/123"',
    '\tif got != want { t.Fatalf("got %q, want %q", got, want) }',
    "}",
    "",
    "func TestBuildLabelURLUsesConfiguredBaseURLWithoutIngressPrefix(t *testing.T) {",
    '\trequest := httptest.NewRequest("GET", "https://ha.example/api/hassio_ingress/abc/api/v1/labelmaker/item/1", nil)',
    '\trequest.Header.Set("X-Homebox-Ingress-Path", "/api/hassio_ingress/abc")',
    '\tgot := buildLabelURL(request, "https://inventory.example", "/item/123", false)',
    '\twant := "https://inventory.example/item/123"',
    '\tif got != want { t.Fatalf("got %q, want %q", got, want) }',
    "}",
    "",
    "func TestNiimbotLayoutOptionsFromEnv(t *testing.T) {",
    '\tt.Setenv("HBOX_LABEL_MAKER_NIIMBOT_QR_LEFT", "3")',
    '\tt.Setenv("HBOX_LABEL_MAKER_NIIMBOT_QR_TOP", "4")',
    '\tt.Setenv("HBOX_LABEL_MAKER_NIIMBOT_TEXT_GAP", "5")',
    '\tt.Setenv("HBOX_LABEL_MAKER_NIIMBOT_TEXT_VERTICAL_GAP", "2")',
    "\twant := niimbotLayoutOptions{QRLeft: 3, QRTop: 4, TextGap: 5, TextVerticalGap: 2}",
    '\tif got := niimbotLayoutOptionsFromEnv(); got != want { t.Fatalf("got %#v, want %#v", got, want) }',
    "}",
    "",
  ].join("\n") + "\n";
fs.writeFileSync(
  path.join(root, "backend/app/api/handlers/v1/niimbot_label_output_test.go"),
  testFile,
  "utf8",
);
