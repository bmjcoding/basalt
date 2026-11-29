#if canImport(SwiftUI)
import SwiftUI
import XCTest
import BasaltTokens
@testable import BasaltUI

/// cimip-gaps-3 T9 (DECISIONS 403, test 12): the generated palette, its resolver, and the controls that paint through it. With no palette (Basalt's own) each
/// paint is today's token; with `.beryl` (the tests' example, ExamplePalettes.swift: Basalt ships no palette) a primary button's fill and ink, a focused field's edge and an on toggle's track and thumb are Beryl's, in both colour
/// schemes (each themed colour holds both), and under Increase Contrast the hooks that stand in for a stepping line are Basalt's again.
final class PaletteTests: XCTestCase {
  let C = Basalt.Colors.self
  let beryl = Basalt.Palette.beryl
  let basalt = Basalt.Palettes.basalt

  func testTheGeneratedPalettes() {
    XCTAssertEqual(basalt.id, "basalt")
    XCTAssertNil(basalt.linkInk)
    XCTAssertNil(basalt.buttonPrimaryFill)
    // Source compatibility only (DECISIONS 454): the stored value is kept and nothing reads it.
    XCTAssertEqual(basalt.pressScale, 0.98)
    XCTAssertEqual(beryl.buttonRadius, 4)
    XCTAssertEqual(beryl.buttonRadiusLarge, 6)
    XCTAssertEqual(beryl.fieldRadius, 4)
    XCTAssertEqual(beryl.fieldRadiusLarge, 6)
    XCTAssertNotNil(beryl.buttonPrimaryFill)
    XCTAssertNil(beryl.chosenFill, "Beryl sets no chosen fill")
    XCTAssertEqual(Basalt.Palettes.named("nope", in: [basalt, beryl]).id, "basalt", "an unknown id is the default")
    XCTAssertEqual(Basalt.Palettes.named("beryl", in: [basalt, beryl]), beryl)
    XCTAssertEqual(Basalt.Palettes.storageKey, "basalt-palette")
  }

  /// `pressScale` is deprecated and ignored (DECISIONS 454: Basalt no longer scales a press). It is kept, with its clamp on the stored value, so an
  /// existing `Palette(…, pressScale: 1)` still compiles; no button reads it.
  func testAPressScaleIsClampedBetweenPoint98AndOne() {
    XCTAssertEqual(Basalt.Palette(id: "x", pressScale: 0.5).pressScale, 0.98)
    XCTAssertEqual(Basalt.Palette(id: "x", pressScale: 3).pressScale, 1)
    XCTAssertEqual(Basalt.Palette(id: "x", pressScale: 1).pressScale, 1)
  }

  /// With the scale gone, every variant's held state is its fill step (DECISIONS 454): in light and dark, at standard and increased contrast, the pressed
  /// fill differs from the unpressed one, hovered or not.
  func testEveryVariantHasAHeldFillStep() {
    func differs(_ a: BasaltPaint, _ b: BasaltPaint, light: Bool) -> Bool {
      (light ? a.color?.light : a.color?.dark) != (light ? b.color?.light : b.color?.dark) || (a.color != nil && a.opacity != b.opacity)
    }
    for variant in BasaltButtonVariant.allCases {
      for contrast in [ColorSchemeContrast.standard, .increased] {
        for hovered in [false, true] {
          let rest = BasaltButtonPaint.of(variant, size: .md, enabled: true, pressed: false, hovered: hovered, palette: basalt, contrast: contrast)
          let held = BasaltButtonPaint.of(variant, size: .md, enabled: true, pressed: true, hovered: hovered, palette: basalt, contrast: contrast)
          for light in [true, false] {
            XCTAssertTrue(differs(held.fill, rest.fill, light: light), "\(variant) \(light ? "light" : "dark") \(contrast) hovered: \(hovered): the held fill steps")
          }
        }
      }
    }
  }

  func testTheResolverDropsSteppingLinesUnderIncreasedContrast() {
    let edge = Basalt.ThemedColor(light: Basalt.RGBA(red: 0.1, green: 0.2, blue: 0.3, alpha: 1), dark: Basalt.RGBA(red: 0.4, green: 0.5, blue: 0.6, alpha: 1))
    let p = Basalt.Palette(id: "x", linkInk: edge, fieldEdge: edge)
    XCTAssertEqual(p.value(\Basalt.Palette.fieldEdge), edge)
    XCTAssertNil(p.value(\Basalt.Palette.fieldEdge, contrast: .increased), "a field edge is a line that steps: Basalt's under more contrast")
    XCTAssertEqual(p.value(\Basalt.Palette.linkInk, contrast: .increased), edge, "an ink that already passed its floor stays")
    XCTAssertEqual(p.resolve(\Basalt.Palette.buttonPrimaryFill, or: C.actionPrimary), C.actionPrimary)
  }

  func testWithNoPaletteEveryPaintIsTodaysToken() {
    for contrast in [ColorSchemeContrast.standard, .increased] {
      let primary = BasaltButtonPaint.of(.primary, size: .md, enabled: true, pressed: false, hovered: false, palette: basalt, contrast: contrast)
      XCTAssertEqual(primary.fill, BasaltPaint(C.actionPrimary))
      XCTAssertEqual(primary.text, BasaltPaint(C.actionPrimaryText))
      XCTAssertEqual(primary.edge, .clear)
      XCTAssertEqual(primary.radius, BasaltControlSize.md.radius)
      let pressed = BasaltButtonPaint.of(.primary, size: .md, enabled: true, pressed: true, hovered: true, palette: basalt, contrast: contrast)
      XCTAssertEqual(pressed.fill, BasaltPaint(C.actionPrimaryPress))
      let disabled = BasaltButtonPaint.of(.primary, size: .md, enabled: false, pressed: false, hovered: false, palette: basalt, contrast: contrast)
      XCTAssertEqual(disabled.fill, BasaltPaint(C.stateSelected))
      XCTAssertEqual(disabled.text, BasaltPaint(C.textDisabled))
      let secondary = BasaltButtonPaint.of(.secondary, size: .md, enabled: true, pressed: false, hovered: false, palette: basalt, contrast: contrast)
      // Take A′, PR 1: no edge at rest, and under Increase Contrast the hairline's stepped value.
      XCTAssertEqual(secondary.edge, contrast == .increased ? BasaltPaint(C.lineContrast) : .clear)
      XCTAssertEqual(secondary.fill, BasaltPaint(C.plate0))
      XCTAssertEqual(BasaltFieldPaint.of(error: false, focused: true, palette: basalt, contrast: contrast).edge, BasaltPaint(contrast == .increased ? C.fieldContrast : C.borderField))
      let on = BasaltTogglePaint.of(on: true, palette: basalt, contrast: contrast)
      XCTAssertEqual(on.track, BasaltPaint(C.actionPrimary))
      XCTAssertEqual(on.thumb, BasaltPaint(C.actionPrimaryText))
      XCTAssertEqual(on.edge, .clear)
    }
  }

  func testBerylPaintsThroughThePublicModifier() {
    // `.basaltPalette(.beryl)` puts the palette in the environment the controls read.
    var env = EnvironmentValues()
    XCTAssertEqual(env.basaltPalette.id, "basalt")
    env.basaltPalette = beryl
    XCTAssertEqual(env.basaltPalette.id, "beryl")
    _ = BasaltButton("Save", variant: .primary) {}.basaltPalette(.beryl)

    let rest = BasaltButtonPaint.of(.primary, size: .md, enabled: true, pressed: false, hovered: false, palette: beryl, contrast: .standard)
    XCTAssertEqual(rest.fill, BasaltPaint(beryl.buttonPrimaryFill))
    XCTAssertEqual(rest.text, BasaltPaint(beryl.buttonPrimaryInk))
    XCTAssertEqual(rest.radius, 4, "md is Basalt's radius-sm on macOS: Beryl's first step")
    let pressed = BasaltButtonPaint.of(.primary, size: .md, enabled: true, pressed: true, hovered: true, palette: beryl, contrast: .standard)
    XCTAssertEqual(pressed.fill, BasaltPaint(beryl.buttonPrimaryFillPress))
    XCTAssertEqual(pressed.text, BasaltPaint(beryl.buttonPrimaryInk))
    XCTAssertEqual(BasaltButtonPaint.of(.primary, size: .lg, enabled: true, pressed: false, hovered: false, palette: beryl, contrast: .standard).radius, 6)

    let focused = BasaltFieldPaint.of(error: false, focused: true, palette: beryl, contrast: .standard)
    XCTAssertEqual(focused.edge, BasaltPaint(beryl.fieldEdgeActive))
    XCTAssertEqual(BasaltFieldPaint.of(error: true, focused: true, palette: beryl, contrast: .standard).edge, BasaltPaint(C.statusDanger), "an error outranks the active edge")
    XCTAssertEqual(BasaltFieldPaint.of(error: false, focused: true, palette: beryl, contrast: .increased).edge, BasaltPaint(C.fieldContrast), "Increase Contrast: Basalt's field edge")

    let on = BasaltTogglePaint.of(on: true, palette: beryl, contrast: .standard)
    XCTAssertEqual(on.track, BasaltPaint(beryl.checkedFill))
    XCTAssertEqual(on.thumb, BasaltPaint(beryl.checkedInk))

    // Both colour schemes: each themed colour holds Beryl's light and dark values.
    XCTAssertEqual(beryl.buttonPrimaryFill?.light, Basalt.RGBA(red: 0.027451, green: 0.294118, blue: 0.341176, alpha: 1))
    XCTAssertEqual(beryl.buttonPrimaryFill?.dark, Basalt.RGBA(red: 0.278431, green: 0.772549, blue: 0.827451, alpha: 1))
  }

  func testADisabledFieldAndToggleTakeNoPaletteEdge() {
    let edge = Basalt.ThemedColor(light: Basalt.RGBA(red: 0, green: 0, blue: 0, alpha: 1), dark: Basalt.RGBA(red: 1, green: 1, blue: 1, alpha: 1))
    let p = Basalt.Palette(id: "x", checkedFill: edge, checkedInk: edge, checkedEdge: edge, fieldEdge: edge)
    XCTAssertEqual(BasaltFieldPaint.of(error: false, focused: false, enabled: false, palette: p, contrast: .standard).edge, BasaltPaint(C.borderField))
    XCTAssertEqual(BasaltFieldPaint.of(error: false, focused: false, enabled: true, palette: p, contrast: .standard).edge, BasaltPaint(edge))
    XCTAssertEqual(BasaltTogglePaint.of(on: true, enabled: false, palette: p, contrast: .standard).edge, .clear)
    XCTAssertEqual(BasaltTogglePaint.of(on: true, enabled: true, palette: p, contrast: .standard).edge, BasaltPaint(edge))
  }

  // Take A′, PR 1 (written, not run: tests are paused, DECISIONS 359): Secondary on the plate, its hover and press the plate under the two washes as one
  // colour, the disabled hover wash, and the Increase Contrast edge in every state; a palette's fill derives its hover and press, and the Outline edges step.
  func testSecondaryIsThePlateWithItsWashedHoverAndPress() {
    for level in 0...3 {
      let plate = BasaltButtonPaint.plate(level)
      XCTAssertEqual(plate, [C.plate0, C.plate1, C.plate2, C.plate3][level])
      let rest = BasaltButtonPaint.of(.secondary, size: .md, enabled: true, pressed: false, hovered: false, palette: basalt, contrast: .standard, level: level)
      XCTAssertEqual(rest.fill, BasaltPaint(plate))
      XCTAssertEqual(rest.text, BasaltPaint(C.textPrimary))
      XCTAssertEqual(rest.edge, .clear)
      let hover = BasaltButtonPaint.of(.secondary, size: .md, enabled: true, pressed: false, hovered: true, palette: basalt, contrast: .standard, level: level)
      XCTAssertEqual(hover.fill, BasaltPaint(plate.under(C.stateHover)))
      XCTAssertEqual(hover.edge, .clear)
      let press = BasaltButtonPaint.of(.secondary, size: .md, enabled: true, pressed: true, hovered: true, palette: basalt, contrast: .standard, level: level)
      XCTAssertEqual(press.fill, BasaltPaint(plate.under(C.stateSelected)))
      let off = BasaltButtonPaint.of(.secondary, size: .md, enabled: false, pressed: false, hovered: false, palette: basalt, contrast: .standard, level: level)
      XCTAssertEqual(off.fill, BasaltPaint(C.stateHover), "disabled is the hover wash, never the enabled plate")
      XCTAssertEqual(off.text, BasaltPaint(C.textDisabled))
      XCTAssertEqual(off.edge, .clear)
    }
    // The recipe: the wash over the plate at the wash's own alpha, in each theme.
    let mixed = C.plate1.under(C.stateSelected)
    XCTAssertEqual(mixed.dark.red, 1 * 0.09 + C.plate1.dark.red * 0.91, accuracy: 1e-9)
    XCTAssertEqual(mixed.light.red, 0 * 0.07 + C.plate1.light.red * 0.93, accuracy: 1e-9)
    XCTAssertEqual(mixed.dark.alpha, 1)
  }

  func testSecondaryUnderIncreaseContrastHasAnEdgeInEveryState() {
    let at = { (enabled: Bool, pressed: Bool, hovered: Bool) in BasaltButtonPaint.of(.secondary, size: .md, enabled: enabled, pressed: pressed, hovered: hovered, palette: self.basalt, contrast: .increased).edge }
    XCTAssertEqual(at(true, false, false), BasaltPaint(C.lineContrast))
    XCTAssertEqual(at(true, false, true), BasaltPaint(C.textSecondary))
    XCTAssertEqual(at(true, true, true), BasaltPaint(C.textSecondary))
    XCTAssertEqual(at(true, true, false), BasaltPaint(C.textSecondary))
    XCTAssertEqual(at(false, false, false), BasaltPaint(C.lineContrast, opacity: 0.5))
    // A palette's Secondary edges are stepping lines: Basalt's edge there.
    let edge = Basalt.ThemedColor(light: Basalt.RGBA(red: 0.8, green: 0.2, blue: 0.2, alpha: 1), dark: Basalt.RGBA(red: 0.2, green: 0.8, blue: 0.8, alpha: 1))
    let p = Basalt.Palette(id: "x", buttonSecondaryEdge: edge, buttonSecondaryEdgeHover: edge)
    XCTAssertEqual(BasaltButtonPaint.of(.secondary, size: .md, enabled: true, pressed: false, hovered: false, palette: p, contrast: .standard).edge, BasaltPaint(edge))
    XCTAssertEqual(BasaltButtonPaint.of(.secondary, size: .md, enabled: true, pressed: false, hovered: false, palette: p, contrast: .increased).edge, BasaltPaint(C.lineContrast))
  }

  func testAPaletteSecondaryFillDerivesItsHoverAndPressUnlessItNamesThem() {
    let fill = Basalt.ThemedColor(light: Basalt.RGBA(red: 0.9, green: 0.9, blue: 0.88, alpha: 1), dark: Basalt.RGBA(red: 0.17, green: 0.17, blue: 0.19, alpha: 1))
    let hover = Basalt.ThemedColor(light: Basalt.RGBA(red: 0.85, green: 0.85, blue: 0.83, alpha: 1), dark: Basalt.RGBA(red: 0.21, green: 0.21, blue: 0.23, alpha: 1))
    let ink = Basalt.ThemedColor(light: Basalt.RGBA(red: 0.05, green: 0.05, blue: 0.05, alpha: 1), dark: Basalt.RGBA(red: 0.96, green: 0.96, blue: 0.96, alpha: 1))
    let derived = Basalt.Palette(id: "d", buttonSecondaryFill: fill, buttonSecondaryInk: ink)
    XCTAssertEqual(BasaltButtonPaint.of(.secondary, size: .md, enabled: true, pressed: false, hovered: true, palette: derived, contrast: .standard).fill, BasaltPaint(fill.under(C.stateHover)))
    XCTAssertEqual(BasaltButtonPaint.of(.secondary, size: .md, enabled: true, pressed: true, hovered: true, palette: derived, contrast: .standard).fill, BasaltPaint(fill.under(C.stateSelected)))
    let named = Basalt.Palette(id: "n", buttonSecondaryFill: fill, buttonSecondaryFillHover: hover, buttonSecondaryInk: ink)
    XCTAssertEqual(BasaltButtonPaint.of(.secondary, size: .md, enabled: true, pressed: false, hovered: true, palette: named, contrast: .standard).fill, BasaltPaint(hover))
  }

  func testOutlineEdgesStepUnderIncreaseContrast() {
    let edge = Basalt.ThemedColor(light: Basalt.RGBA(red: 0.86, green: 0.86, blue: 0.86, alpha: 1), dark: Basalt.RGBA(red: 0.18, green: 0.18, blue: 0.18, alpha: 1))
    let p = Basalt.Palette(id: "q", buttonOutlineEdge: edge, buttonOutlineEdgeHover: edge)
    XCTAssertEqual(p.value(\Basalt.Palette.buttonOutlineEdge), edge)
    XCTAssertNil(p.value(\Basalt.Palette.buttonOutlineEdge, contrast: .increased), "a 1.2:1 Outline edge is Basalt's under Increase Contrast")
    XCTAssertNil(p.value(\Basalt.Palette.buttonOutlineEdgeHover, contrast: .increased))
  }

  func testADisabledPrimaryDrawsNoPaletteEdge() {
    let edge = Basalt.ThemedColor(light: Basalt.RGBA(red: 0, green: 0, blue: 0, alpha: 1), dark: Basalt.RGBA(red: 1, green: 1, blue: 1, alpha: 1))
    let p = Basalt.Palette(id: "x", buttonPrimaryFill: edge, buttonPrimaryEdge: edge)
    XCTAssertEqual(BasaltButtonPaint.of(.primary, size: .md, enabled: true, pressed: false, hovered: false, palette: p, contrast: .standard).edge, BasaltPaint(edge))
    XCTAssertEqual(BasaltButtonPaint.of(.primary, size: .md, enabled: false, pressed: false, hovered: false, palette: p, contrast: .standard).edge, .clear)
  }
}
#endif
