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

  // No auth in scope: return the seeded fixed user. Real auth would replace
  // only this method.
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
