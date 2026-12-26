# frozen_string_literal: true

# PLMA: a page and a menu entry for every collection that was added after the first five.
# Those five have files in pages/ and lines in _data/config-nav.csv. The others are known only from
# _data/plma-collections.csv, which tools/build-collections.mjs writes from the approved public descriptions.
module PlmaCollections
  class Pages < Jekyll::Generator
    priority :high

    def generate(site)
      nav = site.data['config-nav']
      taken = site.pages.map(&:url)
      (site.data['plma-collections'] || []).each do |c|
        url = "/#{c['slug']}.html"
        next if site.pages.any? { |p| p.data['layout'] == 'collection' && p.data['code'] == c['code'] }
        raise "A collection has a code that cannot be a page: #{c['code']}" if !c['slug'].to_s.match?(/\A[a-z]{2,8}\z/) || taken.include?(url)

        page = Jekyll::PageWithoutAFile.new(site, site.source, '', "#{c['slug']}.html")
        page.data.merge!('title' => c['name'], 'layout' => 'collection', 'permalink' => url, 'code' => c['code'])
        site.pages << page
        after = nav.rindex { |n| n['dropdown_parent'] == 'Collections' }
        nav.insert(after + 1, { 'display_name' => c['name'].sub(/ Collection\z/, ''), 'stub' => url, 'dropdown_parent' => 'Collections' })
      end
    end
  end
end
