import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsInt, Min, ValidateNested } from 'class-validator';

/**
 * A single requested line. Field name `variant_id` matches the API contract in
 * the spec verbatim.
 */
export class CreateOrderItemDto {
  @ApiProperty({ example: 12, description: 'Id of the product variant to order' })
  @IsInt()
  @Min(1)
  variant_id: number;

  @ApiProperty({ example: 2, minimum: 1 })
  @IsInt()
  @Min(1)
  quantity: number;
}

export class CreateOrderDto {
  @ApiProperty({ type: [CreateOrderItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}
