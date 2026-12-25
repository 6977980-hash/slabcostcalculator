<?php
/**
 * Thickened-edge (monolithic) slab concrete, on /foundation/ and the footing
 * calculator. JS: initEdgeCalculator(). Pass the starting slab as
 * ['dims' => [length ft, width ft, floor in, edge depth in]].
 *
 * @package SlabCostCalculator
 */

if (!defined('ABSPATH')) {
    exit;
}

$sd = Slab_Data::all();
$dims = isset($args['dims']) ? $args['dims'] : [24, 24, 5, $sd['monolithic']['edge_depth_in'][0]];
list($l, $w, $t, $depth) = $dims;
$waste = $sd['concrete']['waste_pct'];
$rate = $sd['concrete']['ready_mix_default'];
$floor_yd = Slab_Data::estimate($l, $w, $t)['order_yd'];
$edge_yd = Slab_Data::edge_yd($l, $w, $t, $depth);
$total_yd = $floor_yd + $edge_yd;
$order_yd = Slab_Data::order_step($total_yd);
$trucks = (int) ceil($order_yd / $sd['delivery']['truck_capacity_yd'][0] - 1e-9);
?>
<div id="thickened-edge" class="slab-anchor">
<div id="subcalc-edge" class="subcalc-card" style="border: 2px solid var(--primary-600);">
  <h2 style="font-size: 1.25rem; margin-top: 0; border: none;">Thickened Edge (Monolithic Slab) Calculator</h2>
  <p class="calc-field-note" style="margin-bottom: 1rem;">Concrete for a floor and its thickened edge poured together. Enter the edge size from your plans or building department.</p>
  <div class="input-grid-3">
    <div class="calc-form-group">
      <label for="edge-length" class="calc-label">Slab Length (ft)</label>
      <input type="number" id="edge-length" class="calc-control" value="<?php echo esc_attr($l); ?>" min="0.1" step="0.5">
    </div>
    <div class="calc-form-group">
      <label for="edge-width" class="calc-label">Slab Width (ft)</label>
      <input type="number" id="edge-width" class="calc-control" value="<?php echo esc_attr($w); ?>" min="0.1" step="0.5">
    </div>
    <div class="calc-form-group">
      <label for="edge-thick" class="calc-label">Floor Thickness (inches)</label>
      <input type="number" id="edge-thick" class="calc-control" value="<?php echo esc_attr($t); ?>" min="1" max="48" step="0.5">
    </div>
  </div>
  <div class="input-grid-2">
    <div class="calc-form-group">
      <label for="edge-edge-width" class="calc-label">Edge Width (inches)</label>
      <input type="number" id="edge-edge-width" class="calc-control" value="<?php echo (int) $sd['monolithic']['edge_width_in']; ?>" min="1" step="1">
      <p class="calc-field-note">Width at the bottom of the trench.</p>
    </div>
    <div class="calc-form-group">
      <label for="edge-depth" class="calc-label">Edge Depth (inches)</label>
      <input type="number" id="edge-depth" class="calc-control" value="<?php echo esc_attr($depth); ?>" min="1" max="120" step="1">
      <p class="calc-field-note">From the top of the slab to the bottom of the edge.</p>
    </div>
  </div>
  <div class="input-grid-2">
    <div class="calc-form-group">
      <label for="edge-side" class="calc-label">Inner Side of the Trench</label>
      <select id="edge-side" class="calc-control">
        <option value="upright" selected>Upright</option>
        <option value="sloped">Sloped at 45°</option>
      </select>
    </div>
    <div class="calc-form-group">
      <label for="edge-waste" class="calc-label">Waste Allowance</label>
      <select id="edge-waste" class="calc-control">
        <?php foreach ([0 => 'Exact', 5 => 'Simple', 10 => 'Recommended', 15 => 'Uneven Grade', 20 => 'Excavated/Rough'] as $pct => $label) : ?>
          <option value="<?php echo (int) $pct; ?>"<?php selected($pct, $waste); ?>><?php echo esc_html($pct . '% (' . $label . ')'); ?></option>
        <?php endforeach; ?>
      </select>
    </div>
  </div>
  <div class="quantities-grid" style="margin-top: 1.25rem;">
    <div class="quantity-card" style="background: var(--primary-50); border-color: var(--primary-200);">
      <div class="quantity-card-label">Floor + Edge (w/ waste)</div>
      <div id="edge-out-total" class="quantity-card-value" style="color: var(--primary-800);"><?php echo esc_html(number_format($total_yd, 2)); ?> yd³</div>
      <div id="edge-out-order" class="quantity-card-note">Suggested order: <?php echo esc_html(number_format($order_yd, 2)); ?> yd³, about <?php echo (int) $trucks; ?> truckload<?php echo $trucks === 1 ? '' : 's'; ?></div>
    </div>
    <div class="quantity-card">
      <div class="quantity-card-label">Extra for the Edge (w/ waste)</div>
      <div id="edge-out-edge" class="quantity-card-value"><?php echo esc_html(number_format($edge_yd, 2)); ?> yd³</div>
      <div id="edge-out-cost" class="quantity-card-note">About <?php echo esc_html(Slab_Data::money($edge_yd * $rate, 0)); ?> of ready-mix at <?php echo esc_html(Slab_Data::money($rate, 0)); ?>/yd³</div>
    </div>
    <div class="quantity-card">
      <div class="quantity-card-label">Floor Only (w/ waste)</div>
      <div id="edge-out-floor" class="quantity-card-value"><?php echo esc_html(number_format($floor_yd, 2)); ?> yd³</div>
    </div>
    <div class="quantity-card">
      <div class="quantity-card-label">All of It in 80-lb Bags</div>
      <div id="edge-out-bags" class="quantity-card-value"><?php echo esc_html(number_format(Slab_Data::bags($total_yd * 27))); ?> bags</div>
    </div>
  </div>
  <p class="calc-field-note">Formula: edge = (slab area − area inside the edge) × (edge depth − floor thickness) ÷ 12 ÷ 27. This counts concrete only. It does not size the edge, set a frost depth or design the rebar, and digging and steel cost extra.</p>
</div>
</div>
