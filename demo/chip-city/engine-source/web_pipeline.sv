// Browser observation shim only. No raster, color or depth behavior here.
module web_pipeline (
    input logic clk, rst_n,
    input logic triangle_valid,
    output logic triangle_ready,
    input logic signed [15:0] triangle_x0, triangle_y0, triangle_x1, triangle_y1, triangle_x2, triangle_y2,
    input logic [15:0] triangle_depth0, triangle_depth1, triangle_depth2,
    input logic [31:0] triangle_color0, triangle_color1, triangle_color2,
    input logic [7:0] triangle_primitive_id,
    input logic pixel_ready,
    output logic pixel_valid,
    output logic [5:0] pixel_x, pixel_y,
    output logic [15:0] pixel_depth,
    output logic [31:0] pixel_color,
    output logic [7:0] pixel_primitive_id,
    output logic setup_active, raster_active, interpolation_active, depth_active,
    output logic raster_transfer, depth_transfer, depth_pass, busy
);
    graphics_accelerator_beta dut (
        .clk(clk), .rst_n(rst_n), .triangle_valid(triangle_valid), .triangle_ready(triangle_ready),
        .triangle_x0(triangle_x0), .triangle_y0(triangle_y0), .triangle_x1(triangle_x1), .triangle_y1(triangle_y1),
        .triangle_x2(triangle_x2), .triangle_y2(triangle_y2),
        .triangle_depth0(triangle_depth0), .triangle_depth1(triangle_depth1), .triangle_depth2(triangle_depth2),
        .triangle_color0(triangle_color0), .triangle_color1(triangle_color1), .triangle_color2(triangle_color2),
        .triangle_primitive_id(triangle_primitive_id), .pixel_ready(pixel_ready), .pixel_valid(pixel_valid),
        .pixel_x(pixel_x), .pixel_y(pixel_y), .pixel_depth(pixel_depth), .pixel_color(pixel_color),
        .pixel_primitive_id(pixel_primitive_id)
    );
    assign setup_active = dut.setup_out_valid;
    assign raster_active = !dut.raster_setup_ready;
    assign interpolation_active = dut.raster_pixel_valid || dut.fragment_valid;
    assign depth_active = dut.fragment_valid || pixel_valid;
    assign raster_transfer = dut.raster_pixel_valid && dut.raster_pixel_ready;
    assign depth_transfer = dut.fragment_valid && dut.fragment_ready;
    // Status comes from the same live RAM entry and inputs as the upstream stage.
    assign depth_pass = depth_transfer &&
        (dut.fragment_depth < dut.depth_stage.depth_buffer[dut.depth_stage.depth_index]);
    assign busy = setup_active || raster_active || dut.fragment_valid || pixel_valid;
endmodule
