import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { ProductQueryDto } from './dto/product-query.dto';
import { AttributeFilters, AttributeFilterMap } from './decorators/attribute-filters.decorator';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({
    summary: 'List products with pagination, filtering and sorting',
    description:
      'Supports pagination, category filter, price range, in-stock filter, ' +
      'sorting by price/created_at, and dynamic attribute filters passed as ' +
      'plain query params (e.g. ?color=green&material=velvet).',
  })
  @ApiQuery({
    name: 'color',
    required: false,
    description: 'Example of a dynamic attribute filter. Any attribute code works.',
  })
  findAll(
    @Query() query: ProductQueryDto,
    @AttributeFilters() attributeFilters: AttributeFilterMap,
  ) {
    return this.productsService.findAll(query, attributeFilters);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get full product detail',
    description:
      'Returns product info, its variants with attributes, price and stock, ' +
      'and associated media (images/videos).',
  })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.findOne(id);
  }
}
