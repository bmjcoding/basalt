#if canImport(SwiftUI)
import SwiftUI
import BasaltTokens

public enum BasaltStatus: Sendable, CaseIterable {
  case info, success, warning, danger

  /// The status's colour under a palette (cimip-gaps-3 T10: a palette may correct a status's lightness for its ground, never its hue or chroma).
  func color(_ palette: Basalt.Palette) -> Color {
    switch self {
    case .info: return palette.color(.textSecondary).color
    case .success: return palette.color(.statusSuccess).color
    case .warning: return palette.color(.statusWarning).color
    case .danger: return palette.color(.statusDanger).color
    }
  }
  var symbol: String {
    switch self {
    case .info: return "info.circle"
    case .success: return "checkmark.circle"
    case .warning: return "exclamationmark.triangle"
    case .danger: return "exclamationmark.circle"
    }
  }
}

public struct BasaltCard<Content: View>: View {
  private let content: Content
  @Environment(\.colorSchemeContrast) private var contrast
  @Environment(\.basaltPalette) private var palette
  public init(@ViewBuilder content: () -> Content) { self.content = content() }

  public var body: some View {
    VStack(alignment: .leading, spacing: Basalt.Space.s4) { content }
      // What it holds sits on level 1 (its fill is surface-raised), so a Secondary Button in it takes plate-1.
      .basaltSurfaceLevel(1)
      .frame(maxWidth: .infinity, alignment: .leading)
      // The card's inset is space-5 (20), as the web's card (take A′, the a2 council's item 2).
      .padding(Basalt.Space.s5)
      .background(palette.color(.surfaceRaised).color, in: RoundedRectangle(cornerRadius: Basalt.Radius.lg))
      .overlay(RoundedRectangle(cornerRadius: Basalt.Radius.lg).strokeBorder(palette.color(.borderRim, contrast: contrast).color))
      // The rim's top edge is one solid line a little lighter in dark, over the straight part only. No gradient.
      .overlay(alignment: .top) {
        Rectangle().fill(palette.color(.borderRimTop, contrast: contrast).color).frame(height: 1).padding(.horizontal, Basalt.Radius.lg)
      }
  }
}

public struct BasaltBadge: View {
  @Environment(\.colorSchemeContrast) private var contrast
  @Environment(\.basaltPalette) private var palette
  private let title: String
  private let status: BasaltStatus?
  private let plain: Bool
  public init(_ title: String, status: BasaltStatus? = nil, plain: Bool = false) {
    self.title = title; self.status = status; self.plain = plain
  }

  public var body: some View {
    HStack(spacing: Basalt.Space.s1_5) {
      if let status { Circle().fill(status.color(palette)).frame(width: Basalt.Size.dot, height: Basalt.Size.dot).accessibilityHidden(true) }
      Text(title).basaltType(Basalt.TypeScale.xs, weight: .medium).foregroundStyle(palette.color(.textSecondary).color)
    }
    .padding(.horizontal, plain ? 0 : Basalt.Space.s2_5)
    .padding(.vertical, plain ? 0 : Basalt.Space.s0_5)
    .overlay(RoundedRectangle(cornerRadius: Basalt.Radius.xs).strokeBorder(plain ? .clear : palette.color(.borderHairline, contrast: contrast).color))
    .accessibilityElement(children: .combine)
  }
}

public struct BasaltCallout<Actions: View>: View {
  private let title: String
  private let description: String?
  private let status: BasaltStatus
  private let actions: Actions
  @Environment(\.colorSchemeContrast) private var systemContrast
  @Environment(\.basaltPalette) private var palette
  /// For the tests, which render the increased mode with it: SwiftUI's own value is read-only, and a hosted view does not take it from its appearance.
  /// Internal, so no app sees it.
  var contrastOverride: ColorSchemeContrast?
  private var contrast: ColorSchemeContrast { contrastOverride ?? systemContrast }

  public init(_ title: String, description: String? = nil, status: BasaltStatus = .info, @ViewBuilder actions: () -> Actions) {
    self.title = title; self.description = description; self.status = status; self.actions = actions()
  }

  public var body: some View {
    HStack(alignment: .top, spacing: Basalt.Space.s3) {
      Image(systemName: status.symbol).basaltScaledSymbol(16, weight: .semibold).foregroundStyle(status.color(palette)).accessibilityHidden(true)
      VStack(alignment: .leading, spacing: Basalt.Space.s1) {
        Text(title).basaltType(Basalt.TypeScale.sm, weight: .medium).foregroundStyle(status == .danger ? palette.color(.statusDanger).color : palette.color(.textPrimary).color)
        if let description { Text(description).basaltType(Basalt.TypeScale.sm).foregroundStyle(palette.color(.textSecondary).color) }
        // Its actions sit on the callout's own surface (surface-raised, level 1), so a Secondary action takes plate-1, not the page's plate.
        actions.basaltSurfaceLevel(1)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
    .padding(Basalt.Space.s4)
    // Radius 8, as the web callout and foundations have it. Success, warning and danger draw their rim in the status colour at 45%
    // mixed in sRGB over the callout's own level (surfaceRaised), one solid colour on every side; info keeps the neutral hairline.
    .background(palette.color(.surfaceRaised).color, in: RoundedRectangle(cornerRadius: Basalt.Radius.md))
    .overlay(RoundedRectangle(cornerRadius: Basalt.Radius.md).strokeBorder(rim))
  }

  /// Info's neutral hairline steps to `line-contrast` under Increase Contrast, as every other Basalt line does. The status rims are one solid colour
  /// already, mixed from the status colour, and do not step (foundations, "More contrast": status does not change).
  private var rim: Color {
    guard let rim = status.rim(palette) else { return palette.color(.borderHairline, contrast: contrast).color }
    return rim.color
  }
}

extension BasaltStatus {
  /// The callout's rim: the status colour at 45% mixed in sRGB over the callout's own level, in each appearance. Info has none (it
  /// keeps the neutral rim), and a toast takes neither.
  func rim(_ palette: Basalt.Palette = .basalt) -> Basalt.ThemedColor? {
    // Over the palette's raised fill (cimip-gaps-3 T10), in its corrected status colour.
    let base = palette.color(.surfaceRaised)
    let status: Basalt.ThemedColor
    switch self {
    case .info: return nil
    case .success: status = palette.color(.statusSuccess)
    case .warning: status = palette.color(.statusWarning)
    case .danger: status = palette.color(.statusDanger)
    }
    return status.mixed(over: base, amount: 0.45)
  }
}

extension BasaltCallout where Actions == EmptyView {
  public init(_ title: String, description: String? = nil, status: BasaltStatus = .info) {
    self.init(title, description: description, status: status) { EmptyView() }
  }
}

public struct BasaltProgress: View {
  @Environment(\.basaltPalette) private var palette
  private let title: String
  private let value: Double?
  private let total: Double

  public init(_ title: String, value: Double? = nil, total: Double = 1) {
    self.title = title; self.value = value; self.total = total
  }

  public var body: some View {
    ProgressView(title, value: value, total: total)
      .progressViewStyle(BasaltProgressStyle())
      .basaltType(Basalt.TypeScale.sm)
      .foregroundStyle(palette.color(.textPrimary).color)
      .tint(palette.color(.actionPrimary).color)
      .accessibilityLabel(Text(title))
  }
}

public struct BasaltProgressStyle: ProgressViewStyle {
  public init() {}
  public func makeBody(configuration: Configuration) -> some View { ProgressSurface(configuration: configuration) }

  /// A view of its own, so the style reads the palette from the environment when it is used on its own, outside BasaltProgress (cimip-gaps-3 T10).
  private struct ProgressSurface: View {
    let configuration: ProgressViewStyleConfiguration
    @Environment(\.basaltPalette) private var palette
    var body: some View {
      VStack(alignment: .leading, spacing: Basalt.Space.s1_5) {
        configuration.label
        if let fraction = configuration.fractionCompleted {
          GeometryReader { geometry in
            Capsule().fill(palette.color(.borderInput).color)
              .overlay(alignment: .leading) { Capsule().fill(palette.color(.actionPrimary).color).frame(width: geometry.size.width * min(1, max(0, fraction))) }
          }
          .frame(height: Basalt.Size.track)
        } else {
          ProgressView().progressViewStyle(.circular).controlSize(.small).tint(palette.color(.textSecondary).color)
        }
      }
    }
  }
}

public struct BasaltEmptyState<Actions: View>: View {
  @Environment(\.basaltPalette) private var palette
  private let title: String
  private let description: String
  private let symbol: String?
  private let actions: Actions

  public init(_ title: String, description: String, systemImage: String? = nil, @ViewBuilder actions: () -> Actions) {
    self.title = title; self.description = description; self.symbol = systemImage; self.actions = actions()
  }

  public var body: some View {
    VStack(spacing: Basalt.Space.s2) {
      if let symbol { Image(systemName: symbol).basaltScaledSymbol(24).foregroundStyle(palette.color(.textSecondary).color).accessibilityHidden(true) }
      Text(title).basaltType(Basalt.TypeScale.lg, weight: .medium).foregroundStyle(palette.color(.textPrimary).color).accessibilityAddTraits(.isHeader)
      Text(description).basaltType(Basalt.TypeScale.base).foregroundStyle(palette.color(.textSecondary).color)
      actions.padding(.top, Basalt.Space.s3)
    }
    .multilineTextAlignment(.center)
    .frame(maxWidth: .infinity)
    .padding(Basalt.Space.s6)
  }
}

extension BasaltEmptyState where Actions == EmptyView {
  public init(_ title: String, description: String, systemImage: String? = nil) {
    self.init(title, description: description, systemImage: systemImage) { EmptyView() }
  }
}

public struct BasaltDivider: View {
  @Environment(\.colorSchemeContrast) private var contrast
  @Environment(\.basaltPalette) private var palette
  public init() {}
  public var body: some View { Rectangle().fill(palette.color(.borderDivider, contrast: contrast).color).frame(height: Basalt.Size.hairline).accessibilityHidden(true) }
}
#endif
