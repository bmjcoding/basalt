#if canImport(SwiftUI) && os(macOS)
import AppKit
import SwiftUI
import XCTest
import BasaltTokens
@testable import BasaltUI

/// Take A′ PR 2 (the a2 council's item 2): a BasaltCard insets what it holds by space-5 (20) on every side, as the web's card. Written, not run (DECISIONS 359).
@MainActor
final class CardTests: XCTestCase {
  func testTheCardInsetIsSpaceFive() {
    XCTAssertEqual(Basalt.Space.s5, 20)
    let host = NSHostingView(rootView: BasaltCard { Color.clear.frame(width: 100, height: 40) }.fixedSize())
    host.layoutSubtreeIfNeeded()
    let size = host.fittingSize
    XCTAssertEqual(size.height, 40 + 2 * Basalt.Space.s5, accuracy: 0.5, "20 above and 20 below")
    XCTAssertEqual(size.width, 100 + 2 * Basalt.Space.s5, accuracy: 0.5, "20 at each side")
  }
}
#endif
