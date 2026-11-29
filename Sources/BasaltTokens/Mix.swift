// Mixing, by hand (not generated): what CSS `color-mix(in srgb, …)` gives, where foundations asks for it: a status callout's rim, and a Secondary Button's hover and press.

extension Basalt.RGBA {
  /// This colour at `amount` (0 to 1) mixed over `base` in sRGB, opaque: `color-mix(in srgb, this amount, base)`.
  public func mixed(over base: Basalt.RGBA, amount: Double) -> Basalt.RGBA {
    Basalt.RGBA(
      red: red * amount + base.red * (1 - amount),
      green: green * amount + base.green * (1 - amount),
      blue: blue * amount + base.blue * (1 - amount),
      alpha: 1
    )
  }
}

extension Basalt.ThemedColor {
  /// This colour at `amount` mixed over `base` in each theme, opaque.
  public func mixed(over base: Basalt.ThemedColor, amount: Double) -> Basalt.ThemedColor {
    Basalt.ThemedColor(light: light.mixed(over: base.light, amount: amount), dark: dark.mixed(over: base.dark, amount: amount))
  }
}

extension Basalt.ThemedColor {
  /// A translucent `wash` (a hover or selected wash) drawn over this opaque colour in each theme, as one opaque colour: the wash's own alpha is the amount, so
  /// no percentage is written twice. What the web's `color-mix(in srgb, <ink> <alpha>, <fill>)` gives for a Secondary's hover and press (take A′, PR 1).
  public func under(_ wash: Basalt.ThemedColor) -> Basalt.ThemedColor {
    Basalt.ThemedColor(light: wash.light.mixed(over: light, amount: wash.light.alpha), dark: wash.dark.mixed(over: dark, amount: wash.dark.alpha))
  }
}
