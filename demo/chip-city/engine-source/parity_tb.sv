`timescale 1ns/1ps
module parity_tb;
    reg clk=0, rst_n=0, triangle_valid=0, pixel_ready=1;
    reg signed [15:0] triangle_x0=0, triangle_y0=0, triangle_x1=0, triangle_y1=0, triangle_x2=0, triangle_y2=0;
    reg [15:0] triangle_depth0=0, triangle_depth1=0, triangle_depth2=0;
    reg [31:0] triangle_color0=0, triangle_color1=0, triangle_color2=0;
    reg [7:0] triangle_primitive_id=0;
    wire triangle_ready, pixel_valid, setup_active, raster_active, interpolation_active, depth_active;
    wire raster_transfer, depth_transfer, depth_pass, busy;
    wire [5:0] pixel_x, pixel_y;
    wire [15:0] pixel_depth;
    wire [31:0] pixel_color;
    wire [7:0] pixel_primitive_id;
    web_pipeline dut (.*);
    integer input_file, count=0, result;
    initial begin
        input_file=$fopen("stimuli.txt","r");
        if (!input_file) $fatal(1,"Can't open stimuli.txt");
        #1 clk=1; #1 clk=0; #1 rst_n=1;
        while (!$feof(input_file)) begin
            result=$fscanf(input_file,"%d %d %d %d %d %h %d %d %d %h %d %d %d %h %d\n",
                triangle_valid,pixel_ready,
                triangle_x0,triangle_y0,triangle_depth0,triangle_color0,
                triangle_x1,triangle_y1,triangle_depth1,triangle_color1,
                triangle_x2,triangle_y2,triangle_depth2,triangle_color2,
                triangle_primitive_id);
            if (result != 15) $fatal(1, "bad line %0d: %0d", count, result);
            #1;
            $write("%0d %0d %0d %0d %0d %0d %0d %0d ",triangle_ready,
                triangle_valid && triangle_ready,pixel_valid,setup_active,raster_active,
                interpolation_active, depth_active, depth_transfer);
            if (pixel_valid) $write("%0d %0d %0d %h %0d ",pixel_x,pixel_y,pixel_depth,pixel_color,pixel_primitive_id);
            #1 clk=1; #1 clk=0; #1;
            $display("%0d",busy);
            count=count+1;
        end
        $finish;
    end
endmodule
