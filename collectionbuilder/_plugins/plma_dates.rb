# frozen_string_literal: true

require "date"

# PLMA: dates are kept in the form that sorts (1980/1999, 198X, 1986-05-01). Visitors read them in words.
# The same rules are in makeCard in _includes/js/browse-js.html.
module PlmaDates
  MONTHS = %w[January February March April May June July August September October November December].freeze

  def plma_date(value)
    value.to_s.strip.split('/').map { |d| one_date(d.strip) }.join(' to ')
  end

  # The presidents in office during a date (1989, 198X, 1986-02 or a span), from _data/plma-terms.json.
  # A few days at the edge of a year do not count, as in public/administrations.js.
  def plma_presidents(value, terms)
    from, to = value.to_s.strip.split('/')
    a = edge(from, false)
    b = edge(to || from, true)
    return '' unless a && b && a <= b

    terms.select { |_, s, e| ([b, Date.parse(e)].min - [a, Date.parse(s)].max).to_i >= (b - a > 300 ? 3 : 0) }.map(&:first).join('; ')
  end

  private

  def edge(date, last)
    y, m, d = date.to_s.strip.gsub(/x/i, last ? '9' : '0').split('-')
    return nil unless y =~ /\A\d{4}\z/

    Date.new(y.to_i, (m || (last ? 12 : 1)).to_i, d ? d.to_i : (last ? -1 : 1))
  rescue Date::Error
    nil
  end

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
