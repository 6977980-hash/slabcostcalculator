<?php
/**
 * RELATED LINKS FOR ARTICLES AND CALCULATORS
 *
 * One hand-picked list per page, shown as "Related Guides & Calculators" by
 * template-parts/related-links.php (articles, calculator pages, tool pages).
 * Search Console (2026-12-24) listed several useful pages as "Discovered,
 * currently not indexed" that had only three to nine links from page
 * content, so these lists favour them where they fit the topic. Slab size
 * pages and project pages keep their own lists (inc/size-pages.php,
 * inc/applications.php).
 *
 * @package SlabCostCalculator
 */

if (!defined('ABSPATH')) {
    exit;
}

class Slab_Related_Links {

    /** Link target => link text, so a page is described the same way everywhere. */
    private static function labels() {
        return [
            'concrete-slab-cost-by-size'                      => 'Concrete slab cost by size',
            'concrete-slab-cost-by-state'                     => 'Concrete slab cost by state',
            'concrete-price-report'                           => '2026 concrete price report',
            'concrete-quote-checker'                          => 'Concrete quote checker',
            'driveway'                                        => 'Driveway slab specs and prices',
            'garage'                                          => 'Garage floor specs and prices',
            'shed'                                            => 'Shed slab specs and prices',
            'patio'                                           => 'Patio slab specs and prices',
            'foundation'                                      => 'Foundation slab specs and prices',
            // Calculators.
            'concrete-volume-calculator'                      => 'Concrete volume calculator',
            'concrete-yard-calculator'                        => 'Cubic yard calculator',
            'concrete-bags-calculator'                        => 'Concrete bags calculator',
            'concrete-waste-calculator'                       => 'Concrete waste calculator',
            'concrete-rebar-calculator'                       => 'Rebar calculator',
            'concrete-wire-mesh-calculator'                   => 'Wire mesh calculator',
            'concrete-form-calculator'                        => 'Concrete form calculator',
            'gravel-base-calculator'                          => 'Gravel base calculator',
            'concrete-footing-calculator'                     => 'Footing and pier calculator',
            'concrete-labor-cost-calculator'                  => 'Concrete labor cost calculator',
            'concrete-removal-cost-calculator'                => 'Concrete removal cost calculator',
            'concrete-cost-per-square-foot-calculator'        => 'Concrete cost per square foot calculator',
            'concrete-mix-calculator'                         => 'Concrete mix ratio calculator',
            'ready-mix-concrete-calculator'                   => 'Ready-mix concrete calculator',
            'fence-post-concrete-calculator'                  => 'Fence post concrete calculator',
            'concrete-steps-calculator'                       => 'Concrete steps calculator',
            'bags-vs-ready-mix-calculator'                    => 'Bags vs. ready-mix calculator',
            // Articles.
            'how-much-does-a-concrete-slab-cost'              => 'How much a concrete slab costs in 2026',
            'concrete-cost-per-square-foot-pricing-matrix'    => 'Price per square foot explained',
            'concrete-cost-per-cubic-yard-pricing-explained'  => 'Concrete cost per cubic yard',
            'how-much-does-a-concrete-driveway-cost'          => 'Concrete driveway cost guide',
            'how-much-does-a-garage-slab-cost'                => 'Garage slab cost guide',
            'concrete-patio-slab-cost-guide'                  => 'Concrete patio cost guide',
            'concrete-shed-pad-cost-and-construction'         => 'Shed pad cost and build guide',
            'concrete-foundation-monolithic-slab-cost'        => 'Monolithic slab foundation cost',
            'how-thick-should-a-concrete-slab-be'             => 'How thick a concrete slab should be',
            'how-much-gravel-do-i-need-under-a-concrete-slab' => 'How much gravel goes under a slab',
            'concrete-slab-reinforcement-rebar-vs-wire-mesh'  => 'Rebar vs. wire mesh',
            'concrete-slab-waste-factor-explained'            => 'Concrete waste factor explained',
            'how-many-bags-of-concrete-do-i-need'             => 'How many bags of concrete you need',
            'how-to-calculate-concrete-for-a-slab'            => 'How to calculate concrete for a slab',
            'how-to-estimate-concrete-labor-cost'             => 'How to estimate concrete labor cost',
            'ready-mix-vs-bagged-concrete'                    => 'Ready-mix vs. bagged concrete',
            'concrete-curing-time-guide'                      => 'Concrete curing time guide',
            'concrete-slab-cracks-causes-and-prevention'      => 'Why slabs crack and how to prevent it',
            'concrete-vs-asphalt-driveway'                    => 'Concrete vs. asphalt driveway',
            'best-time-of-year-to-pour-concrete'              => 'Best time of year to pour concrete',
            'concrete-slab-permits-and-costs'                 => 'Concrete slab permits and costs',
            'yard-prep-checklist-for-a-slab-pour'             => 'Yard prep checklist for a slab pour',
            'slab-vs-crawl-space-foundation'                  => 'Slab vs. crawl space foundation',
            'resurfacing-vs-extending-a-concrete-slab'        => 'Resurfacing vs. extending a slab',
            'concrete-sealers-do-you-need-one'                => 'Concrete sealers: do you need one?',
            'diy-concrete-slab-what-you-can-and-shouldnt-do'  => 'DIY concrete slab: what to do yourself',
        ];
    }

    /** Page slug => related page slugs, in display order. */
    private static function map() {
        return [
            // Articles.
            'how-much-does-a-concrete-slab-cost'              => ['concrete-slab-cost-by-size', 'concrete-slab-cost-by-state', 'how-thick-should-a-concrete-slab-be', 'how-much-does-a-concrete-driveway-cost', 'how-much-does-a-garage-slab-cost', 'concrete-quote-checker'],
            'concrete-cost-per-square-foot-pricing-matrix'    => ['concrete-cost-per-square-foot-calculator', 'concrete-slab-cost-by-size', 'concrete-cost-per-cubic-yard-pricing-explained', 'how-thick-should-a-concrete-slab-be', 'how-to-estimate-concrete-labor-cost'],
            'concrete-cost-per-cubic-yard-pricing-explained'  => ['ready-mix-concrete-calculator', 'concrete-yard-calculator', 'bags-vs-ready-mix-calculator', 'concrete-price-report', 'concrete-cost-per-square-foot-pricing-matrix'],
            'how-much-does-a-concrete-driveway-cost'          => ['driveway', 'concrete-vs-asphalt-driveway', 'how-thick-should-a-concrete-slab-be', 'how-much-gravel-do-i-need-under-a-concrete-slab', 'concrete-removal-cost-calculator'],
            'how-much-does-a-garage-slab-cost'                => ['garage', 'concrete-foundation-monolithic-slab-cost', 'how-thick-should-a-concrete-slab-be', 'how-much-gravel-do-i-need-under-a-concrete-slab', 'concrete-footing-calculator'],
            'concrete-patio-slab-cost-guide'                  => ['patio', 'concrete-steps-calculator', 'how-thick-should-a-concrete-slab-be', 'how-much-gravel-do-i-need-under-a-concrete-slab', 'concrete-sealers-do-you-need-one'],
            'concrete-shed-pad-cost-and-construction'         => ['shed', 'how-much-gravel-do-i-need-under-a-concrete-slab', 'how-many-bags-of-concrete-do-i-need', 'concrete-form-calculator', 'yard-prep-checklist-for-a-slab-pour'],
            'concrete-foundation-monolithic-slab-cost'        => ['foundation', 'concrete-footing-calculator', 'how-much-does-a-garage-slab-cost', 'slab-vs-crawl-space-foundation', 'concrete-slab-permits-and-costs'],
            'how-thick-should-a-concrete-slab-be'             => ['concrete-slab-cost-by-size', 'how-much-gravel-do-i-need-under-a-concrete-slab', 'concrete-slab-reinforcement-rebar-vs-wire-mesh', 'how-much-does-a-concrete-driveway-cost', 'how-much-does-a-garage-slab-cost', 'concrete-volume-calculator'],
            'how-much-gravel-do-i-need-under-a-concrete-slab' => ['gravel-base-calculator', 'how-thick-should-a-concrete-slab-be', 'yard-prep-checklist-for-a-slab-pour', 'concrete-slab-cracks-causes-and-prevention', 'how-much-does-a-concrete-driveway-cost'],
            'concrete-slab-reinforcement-rebar-vs-wire-mesh'  => ['concrete-rebar-calculator', 'concrete-wire-mesh-calculator', 'how-thick-should-a-concrete-slab-be', 'concrete-slab-cracks-causes-and-prevention', 'how-much-does-a-garage-slab-cost'],
            'concrete-slab-waste-factor-explained'            => ['concrete-waste-calculator', 'concrete-yard-calculator', 'how-to-calculate-concrete-for-a-slab', 'how-many-bags-of-concrete-do-i-need', 'ready-mix-vs-bagged-concrete'],
            'how-many-bags-of-concrete-do-i-need'             => ['concrete-bags-calculator', 'fence-post-concrete-calculator', 'bags-vs-ready-mix-calculator', 'ready-mix-vs-bagged-concrete', 'concrete-slab-waste-factor-explained'],
            'how-to-calculate-concrete-for-a-slab'            => ['concrete-volume-calculator', 'concrete-yard-calculator', 'concrete-steps-calculator', 'concrete-slab-waste-factor-explained', 'how-thick-should-a-concrete-slab-be'],
            'how-to-estimate-concrete-labor-cost'             => ['concrete-labor-cost-calculator', 'concrete-quote-checker', 'diy-concrete-slab-what-you-can-and-shouldnt-do', 'how-much-does-a-concrete-driveway-cost', 'concrete-slab-cost-by-state'],
            'ready-mix-vs-bagged-concrete'                    => ['bags-vs-ready-mix-calculator', 'ready-mix-concrete-calculator', 'concrete-bags-calculator', 'concrete-cost-per-cubic-yard-pricing-explained', 'how-many-bags-of-concrete-do-i-need'],
            'concrete-curing-time-guide'                      => ['best-time-of-year-to-pour-concrete', 'concrete-slab-cracks-causes-and-prevention', 'concrete-sealers-do-you-need-one', 'how-much-does-a-concrete-driveway-cost', 'how-thick-should-a-concrete-slab-be'],
            'concrete-slab-cracks-causes-and-prevention'      => ['how-thick-should-a-concrete-slab-be', 'how-much-gravel-do-i-need-under-a-concrete-slab', 'concrete-slab-reinforcement-rebar-vs-wire-mesh', 'concrete-curing-time-guide', 'resurfacing-vs-extending-a-concrete-slab'],
            'concrete-vs-asphalt-driveway'                    => ['how-much-does-a-concrete-driveway-cost', 'driveway', 'how-thick-should-a-concrete-slab-be', 'how-much-gravel-do-i-need-under-a-concrete-slab', 'concrete-removal-cost-calculator'],
            'best-time-of-year-to-pour-concrete'              => ['concrete-curing-time-guide', 'yard-prep-checklist-for-a-slab-pour', 'concrete-slab-cracks-causes-and-prevention', 'how-much-does-a-concrete-driveway-cost', 'concrete-slab-cost-by-state'],
            'concrete-slab-permits-and-costs'                 => ['how-thick-should-a-concrete-slab-be', 'how-much-does-a-garage-slab-cost', 'concrete-shed-pad-cost-and-construction', 'concrete-steps-calculator', 'concrete-quote-checker'],
            'yard-prep-checklist-for-a-slab-pour'             => ['how-much-gravel-do-i-need-under-a-concrete-slab', 'gravel-base-calculator', 'concrete-form-calculator', 'how-thick-should-a-concrete-slab-be', 'concrete-removal-cost-calculator'],
            'slab-vs-crawl-space-foundation'                  => ['foundation', 'concrete-foundation-monolithic-slab-cost', 'how-much-does-a-garage-slab-cost', 'concrete-footing-calculator', 'concrete-slab-permits-and-costs'],
            'resurfacing-vs-extending-a-concrete-slab'        => ['concrete-removal-cost-calculator', 'concrete-slab-cracks-causes-and-prevention', 'concrete-sealers-do-you-need-one', 'how-thick-should-a-concrete-slab-be', 'how-much-does-a-concrete-slab-cost'],
            'concrete-sealers-do-you-need-one'                => ['concrete-curing-time-guide', 'concrete-patio-slab-cost-guide', 'how-much-does-a-concrete-driveway-cost', 'how-much-does-a-garage-slab-cost', 'resurfacing-vs-extending-a-concrete-slab'],
            'diy-concrete-slab-what-you-can-and-shouldnt-do'  => ['yard-prep-checklist-for-a-slab-pour', 'how-many-bags-of-concrete-do-i-need', 'fence-post-concrete-calculator', 'concrete-steps-calculator', 'how-to-estimate-concrete-labor-cost'],
            // Calculator pages.
            'concrete-volume-calculator'                      => ['how-to-calculate-concrete-for-a-slab', 'how-thick-should-a-concrete-slab-be', 'concrete-slab-cost-by-size'],
            'concrete-yard-calculator'                        => ['concrete-cost-per-cubic-yard-pricing-explained', 'concrete-slab-waste-factor-explained', 'concrete-slab-cost-by-size'],
            'concrete-bags-calculator'                        => ['how-many-bags-of-concrete-do-i-need', 'fence-post-concrete-calculator', 'ready-mix-vs-bagged-concrete'],
            'concrete-mix-calculator'                         => ['how-to-calculate-concrete-for-a-slab', 'how-many-bags-of-concrete-do-i-need', 'concrete-curing-time-guide'],
            'ready-mix-concrete-calculator'                   => ['concrete-cost-per-cubic-yard-pricing-explained', 'ready-mix-vs-bagged-concrete', 'concrete-price-report'],
            'concrete-waste-calculator'                       => ['concrete-slab-waste-factor-explained', 'how-to-calculate-concrete-for-a-slab', 'how-much-gravel-do-i-need-under-a-concrete-slab'],
            'concrete-weight-calculator'                      => ['concrete-removal-cost-calculator', 'how-thick-should-a-concrete-slab-be', 'concrete-slab-cost-by-size'],
            'concrete-rebar-calculator'                       => ['concrete-slab-reinforcement-rebar-vs-wire-mesh', 'how-thick-should-a-concrete-slab-be', 'how-much-does-a-concrete-driveway-cost'],
            'concrete-wire-mesh-calculator'                   => ['concrete-slab-reinforcement-rebar-vs-wire-mesh', 'concrete-slab-cracks-causes-and-prevention', 'how-thick-should-a-concrete-slab-be'],
            'concrete-form-calculator'                        => ['yard-prep-checklist-for-a-slab-pour', 'how-thick-should-a-concrete-slab-be', 'concrete-shed-pad-cost-and-construction'],
            'gravel-base-calculator'                          => ['how-much-gravel-do-i-need-under-a-concrete-slab', 'yard-prep-checklist-for-a-slab-pour', 'how-much-does-a-concrete-driveway-cost'],
            'concrete-footing-calculator'                     => ['concrete-foundation-monolithic-slab-cost', 'fence-post-concrete-calculator', 'how-much-does-a-garage-slab-cost'],
            'concrete-labor-cost-calculator'                  => ['how-to-estimate-concrete-labor-cost', 'concrete-quote-checker', 'concrete-slab-cost-by-state'],
            'concrete-removal-cost-calculator'                => ['how-much-does-a-concrete-driveway-cost', 'resurfacing-vs-extending-a-concrete-slab', 'yard-prep-checklist-for-a-slab-pour'],
            'concrete-cost-per-square-foot-calculator'        => ['concrete-cost-per-square-foot-pricing-matrix', 'concrete-slab-cost-by-size', 'concrete-slab-cost-by-state'],
            'concrete-project-cost-calculator'                => ['how-much-does-a-concrete-slab-cost', 'how-much-does-a-garage-slab-cost', 'concrete-quote-checker'],
            // Routed tool pages (inc/tool-pages.php).
            'fence-post-concrete-calculator'                  => ['how-many-bags-of-concrete-do-i-need', 'concrete-footing-calculator', 'concrete-curing-time-guide'],
            'concrete-steps-calculator'                       => ['concrete-patio-slab-cost-guide', 'concrete-form-calculator', 'concrete-slab-permits-and-costs'],
            'bags-vs-ready-mix-calculator'                    => ['ready-mix-vs-bagged-concrete', 'concrete-cost-per-cubic-yard-pricing-explained', 'how-many-bags-of-concrete-do-i-need'],
        ];
    }

    /** @return array list of ['path' => ..., 'text' => ...] for a page slug. */
    public static function get($slug) {
        $map = self::map();
        if (empty($map[$slug])) {
            return [];
        }
        $labels = self::labels();
        $out = [];
        foreach ($map[$slug] as $to) {
            if (isset($labels[$to])) {
                $out[] = ['path' => '/' . $to . '/', 'text' => $labels[$to]];
            }
        }
        return $out;
    }
}
