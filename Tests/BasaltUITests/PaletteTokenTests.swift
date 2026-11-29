#if canImport(SwiftUI)
import SwiftUI
import XCTest
import BasaltTokens
@testable import BasaltUI

/// cimip-gaps-3 T10 (DECISIONS 422, test 12): the generated token hooks and resolver, and the views that paint through them. With no palette each token is
/// today's; under `.hazeAccent` (derivePalette's example, ExamplePalettes.swift: Basalt ships no palette) a card, a callout's rim, the progress style used on
/// its own and a button paint the palette's values, in both appearances (each themed colour holds both) and under Increase Contrast. Written by the builder;
/// not run under the pause (DECISIONS 359): `swift build --build-tests` compiles it.
final class PaletteTokenTests: XCTestCase {
  let C = Basalt.Colors.self
  let basalt = Basalt.Palettes.basalt
  let haze = Basalt.Palette.hazeAccent

  func testTheGeneratedStructCarriesTheTokenHooks() {
    XCTAssertNil(basalt.surface0)
    XCTAssertNil(basalt.textPrimary)
    XCTAssertNil(basalt.statusWarning)
    XCTAssertNil(basalt.plate0)
    XCTAssertNotNil(haze.surface0)
    XCTAssertNotNil(haze.chartHeat1)
    XCTAssertNotNil(haze.artTone4)
    XCTAssertNotNil(haze.plate3, "a palette with surfaces carries the plates they give")
    // The light warning moved one step for the ground; its dark side did not move, so it is Basalt's own token.
    XCTAssertEqual(haze.statusWarning?.dark, C.statusWarning.dark)
    XCTAssertNotEqual(haze.statusWarning?.light, C.statusWarning.light)
  }

  func testWithNoPaletteEveryTokenIsTodays() {
    // Every token resolves under Basalt's own look, in both contrast settings.
    XCTAssertEqual(Basalt.Palette.Token.allCases.map { basalt.color($0) }.count, Basalt.Palette.Token.allCases.count)
    XCTAssertEqual(Basalt.Palette.Token.allCases.map { basalt.color($0, increased: true) }.count, Basalt.Palette.Token.allCases.count)
    XCTAssertEqual(basalt.color(.surfacePage), C.surfacePage)
    XCTAssertEqual(basalt.color(.textPrimary), C.textPrimary)
    XCTAssertEqual(basalt.color(.borderFocus), C.borderFocus)
    XCTAssertEqual(basalt.color(.plate2), C.plate2)
    XCTAssertEqual(basalt.color(.statusDanger), C.statusDanger)
    XCTAssertEqual(basalt.color(.chartHeat1), C.chartHeat1)
    XCTAssertEqual(basalt.color(.surfaceSunken), C.surfaceSunken)
    XCTAssertEqual(basalt.color(.textTertiary, increased: true), C.inkContrast, "under Increase Contrast tertiary ink is secondary")
    XCTAssertEqual(basalt.color(.borderRim, increased: true), C.lineContrast)
    XCTAssertEqual(basalt.color(.borderField, increased: true), C.fieldContrast)
  }

  func testThePaletteFollowsTheGraph() {
    XCTAssertEqual(haze.color(.surfacePage), haze.surface0, "surface-page is surface-0's alias")
    XCTAssertEqual(haze.color(.surfaceRaised), haze.surface1)
    XCTAssertEqual(haze.color(.borderFocus).light, haze.textSecondary?.light, "focus follows the palette's secondary ink")
    XCTAssertEqual(haze.color(.borderFocus).dark, haze.textSecondary?.dark)
    XCTAssertEqual(haze.color(.textInverse), haze.actionPrimaryText)
    XCTAssertEqual(haze.color(.artField), haze.surface0)
    XCTAssertEqual(haze.color(.textTertiary, increased: true), haze.textSecondary, "under Increase Contrast tertiary steps to the palette's secondary")
    XCTAssertEqual(haze.color(.chartObserved), haze.textPrimary)
    XCTAssertEqual(haze.color(.plate0), haze.plate0)
    XCTAssertEqual(haze.color(.statusWarning).dark, C.statusWarning.dark)
  }

  func testACardACalloutRimAndAButtonPaintThePalette() {
    for contrast in [ColorSchemeContrast.standard, .increased] {
      let primary = BasaltButtonPaint.of(.primary, size: .md, enabled: true, pressed: false, hovered: false, palette: haze, contrast: contrast)
      XCTAssertEqual(primary.fill, BasaltPaint(haze.buttonPrimaryFill), "the accent's primary fill")
      let secondary = BasaltButtonPaint.of(.secondary, size: .md, enabled: true, pressed: false, hovered: false, palette: haze, contrast: contrast)
      XCTAssertEqual(secondary.fill, BasaltPaint(haze.plate0), "a secondary at the default level sits on the palette's plate 0, as #183 paints it")
      XCTAssertEqual(secondary.text, BasaltPaint(haze.textPrimary))
      let ghost = BasaltButtonPaint.of(.ghost, size: .md, enabled: true, pressed: false, hovered: false, palette: haze, contrast: contrast)
      XCTAssertEqual(ghost.text, BasaltPaint(haze.textSecondary))
      let field = BasaltFieldPaint.of(error: true, focused: false, palette: haze, contrast: contrast)
      XCTAssertEqual(field.edge, BasaltPaint(haze.color(.statusDanger)))
    }
    // The callout's rim: the status at 45% over the palette's raised fill.
    let rim = BasaltStatus.warning.rim(haze)
    XCTAssertEqual(rim, haze.color(.statusWarning).mixed(over: haze.color(.surfaceRaised), amount: 0.45))
    XCTAssertEqual(BasaltStatus.warning.rim(), BasaltStatus.warning.rim(basalt), "with no palette, today's rim")
    XCTAssertNil(BasaltStatus.info.rim(haze))
  }

  @MainActor
  func testTheViewsRenderUnderThePaletteInBothAppearances() {
    for scheme in [ColorScheme.light, .dark] {
      let views: [AnyView] = [
        AnyView(BasaltCard { Text("Reading") }),
        AnyView(BasaltCallout("Check the sensor", description: "It last reported an hour ago.", status: .warning)),
        AnyView(ProgressView("Upload", value: 0.4).progressViewStyle(BasaltProgressStyle())),
        AnyView(BasaltButton("Save", variant: .primary) {}),
        AnyView(BasaltDivider()),
        AnyView(BasaltEmptyState("No readings", description: "Readings appear here.")),
      ]
      for view in views {
        let host = view.basaltPalette(haze).environment(\.colorScheme, scheme)
        let renderer = ImageRenderer(content: host.frame(width: 240))
        XCTAssertNotNil(renderer.cgImage, "a view under the palette renders in \(scheme)")
      }
    }
  }
}
#endif
