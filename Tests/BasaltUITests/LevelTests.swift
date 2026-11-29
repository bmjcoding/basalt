#if canImport(SwiftUI) && os(macOS)
import AppKit
import SwiftUI
import XCTest
import BasaltTokens
@testable import BasaltUI

/// Take A′ PR 1 (Astra's review): a Secondary Button takes the plate of the surface it sits on, read through the real view hierarchy. On the page it is
/// plate 0; in a BasaltCard and in a page-level BasaltCallout's actions it is plate 1, the surface each paints (surface-raised). Written, not run (DECISIONS 359).
@MainActor
final class LevelTests: XCTestCase {
  final class Seen { var levels: [String: Int] = [:] }

  /// Records the level the environment gives where it is placed, and the Secondary fill that level gives.
  struct Probe: View {
    let name: String
    let seen: Seen
    @Environment(\.basaltLevel) private var level
    var body: some View {
      seen.levels[name] = level
      return Color.clear.frame(width: 1, height: 1)
    }
  }

  private func host<V: View>(_ view: V) {
    let host = NSHostingView(rootView: view)
    host.frame = NSRect(origin: .zero, size: CGSize(width: 400, height: 400))
    host.layoutSubtreeIfNeeded()
    _ = host.fittingSize
  }

  func testTheLevelFollowsTheSurfaceThroughTheHierarchy() {
    let seen = Seen()
    host(VStack {
      Probe(name: "page", seen: seen)
      BasaltCard { Probe(name: "card", seen: seen) }
      BasaltCallout("Parcel held", description: "Until the courier calls back.", status: .warning) { Probe(name: "callout", seen: seen) }
      BasaltCallout("A note") { Probe(name: "info callout", seen: seen) }
    })
    XCTAssertEqual(seen.levels["page"], 0)
    XCTAssertEqual(seen.levels["card"], 1)
    XCTAssertEqual(seen.levels["callout"], 1, "a page-level callout's actions sit on its surface, level 1")
    XCTAssertEqual(seen.levels["info callout"], 1)
    for (name, level) in seen.levels {
      let paint = BasaltButtonPaint.of(.secondary, size: .md, enabled: true, pressed: false, hovered: false, palette: Basalt.Palettes.basalt, contrast: .standard, level: level)
      XCTAssertEqual(paint.fill, BasaltPaint(name == "page" ? Basalt.Colors.plate0 : Basalt.Colors.plate1), name)
    }
  }
}
#endif
