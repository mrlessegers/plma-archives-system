# frozen_string_literal: true

# PLMA: dates are kept in the form that sorts (1980/1999, 198X, 1986-05-01). Visitors read them in words.
# The same rules are in makeCard in _includes/js/browse-js.html.
module PlmaDates
  MONTHS = %w[January February March April May June July August September October November December].freeze

  def plma_date(value)
    value.to_s.strip.split('/').map { |d| one_date(d.strip) }.join(' to ')
  end

  private

  def one_date(date)
    case date
    when /\A(\d{3})X\z/i then "#{Regexp.last_match(1)}0s"
    when /\A(\d{2})XX\z/i then "#{Regexp.last_match(1)}00s"
    when /\A(\d{4})-(0[1-9]|1[0-2])(?:-(\d{2}))?\z/
      year, month, day = Regexp.last_match.captures
      "#{MONTHS[month.to_i - 1]} #{"#{day.to_i}, " if day}#{year}"
    else date
    end
  end
end
Liquid::Template.register_filter(PlmaDates)
