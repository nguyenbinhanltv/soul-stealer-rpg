#pragma once

#include "Katana.h"

namespace hk
{
struct HuskDamage
{
    int HP = 66;
    int Souls = 1;
    Direction Push;
    double SteadyLeft = 0;

    int Receive(const Strike& Contact, RunRandom& Random, std::vector<Burst>& Released)
    {
        if (HP <= 0) return 0;
        const int Damage = std::max(1, static_cast<int>(exact::Round(Contact.Damage)));
        HP -= std::min(HP, Damage);
        Push.X += Contact.DirX * Contact.Push;
        Push.Z += Contact.DirZ * Contact.Push;
        if (HP == 0) ReleaseSouls(Random, Souls, Released);
        return Damage;
    }
};
}
