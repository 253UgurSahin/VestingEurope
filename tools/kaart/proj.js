const d3 = require('d3-geo');
exports.world = d3.geoEqualEarth().rotate([0, 0]).scale(475.112).translate([1300, 636.4]);
exports.europe = d3.geoAzimuthalEqualArea().rotate([-12, -53]).scale(1459.34).translate([556.4, 490.2]);
