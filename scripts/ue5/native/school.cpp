#include "SchoolBuild.h"
#include <iomanip>
#include <iostream>

using namespace hk::school;
static_assert(!Ranked);

int main()
{
    std::cout << std::setprecision(17);
    int Xp, Count;
    while (std::cin >> Xp >> Count)
    {
        if (Count < 0 || Count > 10) return 1;
        Build B;
        B.Skills.resize(static_cast<std::size_t>(Count));
        for (auto& Skill : B.Skills) if (!(std::cin >> Skill)) return 1;
        if (!(std::cin >> B.Augment >> B.Weapon >> B.Charm)) return 1;
        if (const auto Value = Resolve(B, Xp))
        {
            std::cout << Mastery(Xp) << ' ' << Value->Power << ' ' << Value->Tempo << ' '
                      << Value->Health << ' ' << Value->Poise << ' '
                      << (Value->Resonance.empty() ? "-" : Value->Resonance) << '\n';
        }
        else std::cout << "invalid\n";
    }
}
