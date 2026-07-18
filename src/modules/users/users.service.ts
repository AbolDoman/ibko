import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  /**
   * Resolves the "current" customer. Full authentication is out of scope, so we
   * use the seeded fixed user. Isolating this behind a method means swapping in
   * real auth later touches only this call site.
   */
  async getCurrentUser(): Promise<User> {
    const user = await this.userRepository.findOne({ where: {}, order: { id: 'ASC' } });
    if (!user) {
      throw new InternalServerErrorException(
        'No user found. Run the seed script before placing orders.',
      );
    }
    return user;
  }
}
